"""Atomic JSON & WAV persistence adapter in ./sessions/<session_id>/."""

from __future__ import annotations

import json
import os
import wave
from pathlib import Path
from typing import Any, Optional

from backend.config import SESSIONS_DIR
from backend.schemas import (
    CheckpointState,
    CompletedRule,
    SessionState,
    SuitabilityVerdict,
    TranscriptEntry,
    WorkingMemory,
    utc_now_iso,
)


class LocalSessionStorage:
    """Atomic filesystem storage for SessionState, transcripts, WAV audio, and verdicts.

    Designed as a clean adapter interface so a Supabase/SQL backend can be swapped
    in later without modifying the voice pipeline.
    """

    def __init__(self, root_dir: Path = SESSIONS_DIR) -> None:
        self.root_dir = Path(root_dir)
        self.root_dir.mkdir(parents=True, exist_ok=True)

    def session_dir(self, session_id: str) -> Path:
        safe_id = "".join(c for c in session_id if c.isalnum() or c in ("-", "_"))
        path = self.root_dir / (safe_id or "default")
        path.mkdir(parents=True, exist_ok=True)
        return path

    @staticmethod
    def _atomic_write_json(path: Path, data: Any) -> None:
        tmp_path = path.with_suffix(path.suffix + ".tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)

    @staticmethod
    def _read_json(path: Path) -> Optional[Any]:
        if not path.exists():
            return None
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)

    def save_state(self, state: SessionState) -> Path:
        state.checkpoint.last_updated = utc_now_iso()
        path = self.session_dir(state.session_id) / "state.json"
        self._atomic_write_json(path, state.model_dump(mode="json"))
        return path

    def load_state(self, session_id: str) -> Optional[SessionState]:
        path = self.session_dir(session_id) / "state.json"
        raw = self._read_json(path)
        if raw is None:
            return None
        return SessionState.model_validate(raw)

    def init_or_resume_state(
        self, incoming: SessionState, is_resume: bool = False
    ) -> SessionState:
        """Start fresh when is_resume=False, or preserve checkpoints when is_resume=True."""
        if is_resume:
            existing = self.load_state(incoming.session_id)
            if existing is not None and (
                existing.checkpoint.completed_rules
                or existing.checkpoint.roleplay_notes
                or existing.checkpoint.call_attempts > 0
            ):
                existing.checkpoint.call_attempts += 1
                existing.candidate_phone = incoming.candidate_phone
                existing.speaking_pace = incoming.speaking_pace
                existing.status = "initialized"
                self.save_state(existing)
                return existing

        # Fresh call: reset checkpoint, working_memory & remove stale artifacts
        s_dir = self.session_dir(incoming.session_id)
        for stale in ("transcript.json", "verdict.json", "recording.wav", "conversation.txt"):
            stale_path = s_dir / stale
            if stale_path.exists():
                stale_path.unlink()

        incoming.checkpoint = CheckpointState(
            current_stage="GREETING",
            completed_rules=[],
            roleplay_notes=None,
            end_confirmed=False,
            call_attempts=1,
        )
        incoming.working_memory = WorkingMemory(candidate_name=incoming.candidate_profile.name)
        incoming.call_sid = None
        incoming.status = "initialized"
        self.save_state(incoming)
        return incoming

    def mark_rule_complete(
        self, session_id: str, rule_id: str, verified_summary: str
    ) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        if not any(c.rule_id == rule_id for c in state.checkpoint.completed_rules):
            state.checkpoint.completed_rules.append(
                CompletedRule(rule_id=rule_id, verified_summary=verified_summary)
            )
        if state.remaining_rules():
            state.checkpoint.current_stage = "RESUME_QA"
        else:
            state.checkpoint.current_stage = "TELECALLER_ROLEPLAY"
        self.save_state(state)
        return state

    def update_speaking_pace(self, session_id: str, pace: str) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        if pace in ("slow", "normal", "fast"):
            state.speaking_pace = pace  # type: ignore[assignment]
        self.save_state(state)
        return state

    def mark_roleplay_complete(self, session_id: str, roleplay_notes: str) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        state.checkpoint.roleplay_notes = roleplay_notes
        state.checkpoint.current_stage = "CONFIRM_END"
        self.save_state(state)
        return state

    def record_answer_and_keywords(
        self,
        session_id: str,
        question_number: int,
        main_keywords: list[str],
        short_summary: str,
        next_question_topic: Optional[str] = None,
    ) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        wm = state.get_working_memory()
        wm.questions_asked = min(wm.max_questions, max(wm.questions_asked, question_number))
        for kw in main_keywords:
            clean = kw.strip()
            if clean and clean.lower() not in {k.lower() for k in wm.captured_keywords}:
                wm.captured_keywords.append(clean)
        if short_summary.strip():
            wm.question_summaries.append(f"Q{question_number}: {short_summary.strip()}")
        wm.current_question_topic = next_question_topic
        state.checkpoint.current_stage = (
            "CONFIRM_END" if wm.questions_asked >= wm.max_questions else "RESUME_QA"
        )
        self.save_state(state)
        return state

    def finish_candidate_qa(
        self, session_id: str, candidate_questions: list[str]
    ) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        wm = state.get_working_memory()
        for q in candidate_questions:
            clean = q.strip()
            if clean and clean not in wm.candidate_asked_questions:
                wm.candidate_asked_questions.append(clean)
        wm.current_question_topic = "End Confirmation"
        state.checkpoint.current_stage = "CONFIRM_END"
        self.save_state(state)
        return state

    def mark_end_confirmed(self, session_id: str) -> SessionState:
        state = self.load_state(session_id)
        if state is None:
            raise FileNotFoundError(f"Session not found: {session_id}")
        wm = state.get_working_memory()
        wm.end_confirmed = True
        state.checkpoint.end_confirmed = True
        state.checkpoint.current_stage = "COMPLETED"
        state.status = "completed"
        self.save_state(state)
        return state

    def load_transcript(self, session_id: str) -> list[TranscriptEntry]:
        path = self.session_dir(session_id) / "transcript.json"
        raw = self._read_json(path)
        if not raw:
            return []
        return [TranscriptEntry.model_validate(item) for item in raw]

    def append_transcript(self, session_id: str, entry: TranscriptEntry) -> None:
        entries = self.load_transcript(session_id)
        entries.append(entry)
        path = self.session_dir(session_id) / "transcript.json"
        self._atomic_write_json(path, [e.model_dump(mode="json") for e in entries])

    def save_wav(
        self,
        session_id: str,
        pcm_bytes: bytes,
        sample_rate: int = 16000,
        channels: int = 1,
        sample_width: int = 2,
    ) -> Path:
        wav_path = self.session_dir(session_id) / "recording.wav"
        tmp_path = wav_path.with_suffix(".wav.tmp")
        with wave.open(str(tmp_path), "wb") as wf:
            wf.setnchannels(channels)
            wf.setsampwidth(sample_width)
            wf.setframerate(sample_rate)
            wf.writeframes(pcm_bytes)
        os.replace(tmp_path, wav_path)
        return wav_path

    def recording_path(self, session_id: str) -> Path:
        return self.session_dir(session_id) / "recording.wav"

    def save_verdict(self, session_id: str, verdict: SuitabilityVerdict) -> Path:
        path = self.session_dir(session_id) / "verdict.json"
        self._atomic_write_json(path, verdict.model_dump(mode="json"))
        return path

    def load_verdict(self, session_id: str) -> Optional[SuitabilityVerdict]:
        path = self.session_dir(session_id) / "verdict.json"
        raw = self._read_json(path)
        if raw is None:
            return None
        return SuitabilityVerdict.model_validate(raw)


storage = LocalSessionStorage()
