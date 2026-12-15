"""Export readable conversation.txt and append scored rows to interviews_master.csv."""

from __future__ import annotations

import csv
import os
from pathlib import Path
from typing import Optional

from backend.schemas import TranscriptEntry, utc_now_iso
from backend.storage import LocalSessionStorage, storage as default_storage

CSV_HEADERS = [
    "Timestamp",
    "Session ID",
    "Brand",
    "Candidate Name",
    "Phone",
    "Duration (sec)",
    "Q1-Q5 Keywords",
    "Overall Mark (/100)",
    "Communication (/100)",
    "Relevance (/100)",
    "Verdict",
    "HR Notes",
    "Transcript Path",
]


def merge_transcript_turns(entries: list[TranscriptEntry]) -> list[tuple[str, str]]:
    """Merge consecutive streaming transcription fragments from the same speaker."""
    merged: list[tuple[str, str]] = []
    for entry in entries:
        text = entry.text.strip()
        if not text:
            continue
        if merged and merged[-1][0] == entry.speaker:
            merged[-1] = (entry.speaker, f"{merged[-1][1]} {text}".strip())
        else:
            merged.append((entry.speaker, text))
    return merged


def export_conversation_txt(
    session_id: str, store: LocalSessionStorage = default_storage
) -> Path:
    """Write a clean, human-readable conversation.txt in sessions/<session_id>/."""
    state = store.load_state(session_id)
    if state is None:
        raise FileNotFoundError(f"Session not found: {session_id}")
    transcript = store.load_transcript(session_id)
    verdict = store.load_verdict(session_id)
    wm = state.get_working_memory()

    lines: list[str] = [
        f"=== {state.brand_name} | Interview Transcript ===",
        f"Session ID : {state.session_id}",
        f"Candidate  : {wm.candidate_name or state.candidate_profile.name} ({state.candidate_phone})",
        f"Role       : {state.candidate_profile.applied_role}",
        f"Interviewer: {state.interviewer_name}",
        f"Questions  : {wm.questions_asked}/{wm.max_questions}",
        f"Keywords   : {', '.join(wm.captured_keywords) if wm.captured_keywords else 'None'}",
        "",
        "--- CONVERSATION ---",
    ]

    for speaker, text in merge_transcript_turns(transcript):
        if speaker == "interviewer":
            label = f"Interviewer ({state.interviewer_name})"
        elif speaker == "candidate":
            label = f"Candidate ({wm.candidate_name or state.candidate_profile.name})"
        else:
            label = "System"
        lines.append(f"{label}: {text}")

    if wm.question_summaries:
        lines.extend(["", "--- QUESTION SUMMARIES ---", *wm.question_summaries])

    if wm.candidate_asked_questions:
        lines.extend(["", "--- CANDIDATE QUESTIONS ---", *wm.candidate_asked_questions])

    if verdict:
        lines.extend(
            [
                "",
                "--- EVALUATION VERDICT ---",
                f"Verdict      : {verdict.suitability_verdict} ({verdict.overall_score}/100)",
                f"Communication: {verdict.dimension_scores.communication_fluency}/100",
                f"Relevance    : {verdict.dimension_scores.resume_authenticity}/100",
                f"HR Notes     : {verdict.hiring_recommendation}",
            ]
        )

    out_path = store.session_dir(session_id) / "conversation.txt"
    tmp_path = out_path.with_suffix(".txt.tmp")
    tmp_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    os.replace(tmp_path, out_path)
    return out_path


def append_master_csv(
    session_id: str,
    duration_seconds: int = 0,
    store: LocalSessionStorage = default_storage,
    transcript_path: Optional[Path] = None,
) -> Path:
    """Append one scored interview row to sessions/interviews_master.csv."""
    state = store.load_state(session_id)
    if state is None:
        raise FileNotFoundError(f"Session not found: {session_id}")
    verdict = store.load_verdict(session_id)
    wm = state.get_working_memory()
    txt_path = transcript_path or (store.session_dir(session_id) / "conversation.txt")

    csv_path = store.root_dir / "interviews_master.csv"
    write_header = not csv_path.exists() or csv_path.stat().st_size == 0

    row = [
        utc_now_iso(),
        state.session_id,
        state.brand_name,
        wm.candidate_name or state.candidate_profile.name,
        state.candidate_phone,
        duration_seconds,
        ", ".join(wm.captured_keywords),
        verdict.overall_score if verdict else "",
        verdict.dimension_scores.communication_fluency if verdict else "",
        verdict.dimension_scores.resume_authenticity if verdict else "",
        verdict.suitability_verdict if verdict else "PENDING",
        verdict.hiring_recommendation if verdict else "",
        str(txt_path),
    ]

    with open(csv_path, "a", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        if write_header:
            writer.writerow(CSV_HEADERS)
        writer.writerow(row)
    return csv_path


def export_session_outputs(
    session_id: str,
    duration_seconds: int = 0,
    store: LocalSessionStorage = default_storage,
) -> tuple[Path, Path]:
    """Generate conversation.txt and append a row to interviews_master.csv."""
    txt_path = export_conversation_txt(session_id, store=store)
    csv_path = append_master_csv(
        session_id,
        duration_seconds=duration_seconds,
        store=store,
        transcript_path=txt_path,
    )
    return txt_path, csv_path
