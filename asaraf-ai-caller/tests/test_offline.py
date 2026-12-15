"""Offline verification suite for audio bridge, checkpoint recovery, tools, and evaluation."""

from __future__ import annotations

import math
import shutil
import struct
import sys
import tempfile
import wave
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from backend.audio_bridge import StatefulAudioBridge, audioop  # noqa: E402
from backend.evaluator import evaluate_session  # noqa: E402
from backend.gemini_live_agent import execute_tool_call  # noqa: E402
from backend.prompts import build_live_system_prompt  # noqa: E402
from backend.schemas import (  # noqa: E402
    CandidateProfile,
    EvaluationRule,
    SessionState,
    TranscriptEntry,
)
from backend.storage import LocalSessionStorage  # noqa: E402
from backend.telephony import build_twiml_response  # noqa: E402


def _make_sample_state(session_id: str = "test_sess_001") -> SessionState:
    return SessionState(
        session_id=session_id,
        brand_name="Asaraf Academy",
        interviewer_name="Neha",
        candidate_phone="+919876543210",
        speaking_pace="normal",
        candidate_profile=CandidateProfile(
            name="Karthik",
            applied_role="Academic Counselor & Telecaller",
            experience_summary="2 years edtech outbound calling, 60 calls/day.",
            languages=["English", "Tamil"],
        ),
        evaluation_rules=[
            EvaluationRule(id="rule_1", topic="Verify outbound call metrics", required=True),
            EvaluationRule(id="rule_2", topic="Verify parent objection handling", required=True),
        ],
    )


def test_audio_resampling_and_noise_gate() -> None:
    bridge = StatefulAudioBridge()
    assert bridge._noise_gate_rms <= 120
    # Generate 20ms @ 8kHz sine wave (160 samples) above noise floor
    pcm_8k = b"".join(
        struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / 8000)))
        for i in range(160)
    )
    ulaw_in = audioop.lin2ulaw(pcm_8k, 2)
    pcm_16k_first = bridge.ulaw_8k_to_pcm_16k(ulaw_in)
    assert len(pcm_16k_first) in (638, 640), f"Unexpected first frame size: {len(pcm_16k_first)}"
    pcm_16k_second = bridge.ulaw_8k_to_pcm_16k(ulaw_in)
    assert len(pcm_16k_second) == 640, f"Expected 640 bytes on steady-state frame, got {len(pcm_16k_second)}"

    # Soft human speech (~250 RMS) must pass through unmuted
    soft_speech = struct.pack("<320h", *([250] * 320))
    assert bridge.apply_noise_gate(soft_speech) == soft_speech

    # Generate 24kHz PCM -> 8kHz u-law -> 20ms chunks
    pcm_24k = b"".join(
        struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / 24000)))
        for i in range(480)
    )
    ulaw_out = bridge.pcm_24k_to_ulaw_8k(pcm_24k)
    chunks = bridge.chunk_ulaw_frames(ulaw_out)
    assert len(ulaw_out) == 160 and len(chunks) == 1

    # Low-volume static should be gated to silence
    quiet_pcm = struct.pack("<160h", *([20] * 160))
    assert bridge.apply_noise_gate(quiet_pcm) == b"\x00" * len(quiet_pcm)


def test_checkpoint_recovery_and_tools(tmp_dir: Path) -> None:
    store = LocalSessionStorage(root_dir=tmp_dir)
    initial = _make_sample_state("test_drop_001")
    state = store.init_or_resume_state(initial)
    assert not state.is_reconnect()
    assert [r.id for r in state.remaining_rules()] == ["rule_1", "rule_2"]

    # Complete Rule 1 and update pace
    res_pace, hangup = execute_tool_call("test_drop_001", "update_speaking_pace", {"pace": "slow"}, store)
    assert res_pace["speaking_pace"] == "slow" and not hangup

    res_r1, hangup = execute_tool_call(
        "test_drop_001",
        "mark_rule_complete",
        {"rule_id": "rule_1", "verified_summary": "Handled 65 outbound calls/day with 12% conversion."},
        store,
    )
    assert res_r1["remaining_rule_ids"] == ["rule_2"] and not hangup

    # Simulate dropped call & reconnect with same session_id (is_resume=True)
    resumed = store.init_or_resume_state(_make_sample_state("test_drop_001"), is_resume=True)
    assert resumed.is_reconnect()
    assert [r.id for r in resumed.remaining_rules()] == ["rule_2"]
    prompt = build_live_system_prompt(resumed)
    assert "Reconnected Call (`is_reconnect`): True" in prompt
    assert "Progress:" in prompt

    # Fresh call with same session_id (is_resume=False) must reset state
    fresh_again = store.init_or_resume_state(_make_sample_state("test_drop_002"), is_resume=False)
    assert fresh_again.checkpoint.call_attempts == 1
    assert not fresh_again.is_reconnect()
    store.mark_rule_complete("test_drop_002", "rule_1", "Done")
    reset_fresh = store.init_or_resume_state(_make_sample_state("test_drop_002"), is_resume=False)
    assert reset_fresh.checkpoint.call_attempts == 1
    assert not reset_fresh.is_reconnect()
    assert [r.id for r in reset_fresh.remaining_rules()] == ["rule_1", "rule_2"]

    # Complete Rule 2 & Roleplay
    execute_tool_call(
        "test_drop_001",
        "mark_rule_complete",
        {"rule_id": "rule_2", "verified_summary": "De-escalated fee objection using EMI breakdown."},
        store,
    )
    execute_tool_call(
        "test_drop_001",
        "mark_roleplay_complete",
        {"roleplay_notes": "Handled busy and fee objections calmly."},
        store,
    )

    # End-confirmation gate: False must NOT hang up
    res_no, hangup_no = execute_tool_call(
        "test_drop_001", "end_and_save_interview", {"candidate_confirmed": False}, store
    )
    assert not res_no["ok"] and not hangup_no

    # End-confirmation gate: True MUST hang up
    res_yes, hangup_yes = execute_tool_call(
        "test_drop_001", "end_and_save_interview", {"candidate_confirmed": True}, store
    )
    assert res_yes["ok"] and hangup_yes


def test_wav_recording_twiml_and_verdict(tmp_dir: Path) -> None:
    store = LocalSessionStorage(root_dir=tmp_dir)
    store.init_or_resume_state(_make_sample_state("test_eval_001"))
    execute_tool_call(
        "test_eval_001",
        "mark_rule_complete",
        {"rule_id": "rule_1", "verified_summary": "65 calls/day"},
        store,
    )
    execute_tool_call(
        "test_eval_001",
        "mark_rule_complete",
        {"rule_id": "rule_2", "verified_summary": "Calm objection handling"},
        store,
    )
    execute_tool_call(
        "test_eval_001",
        "mark_roleplay_complete",
        {"roleplay_notes": "Strong pitch"},
        store,
    )
    execute_tool_call("test_eval_001", "end_and_save_interview", {"candidate_confirmed": True}, store)

    store.append_transcript(
        "test_eval_001",
        TranscriptEntry(speaker="candidate", text="I handled 65 calls daily and resolved parent fee concerns."),
    )
    wav_path = store.save_wav("test_eval_001", b"\x00\x00" * 1600, sample_rate=16000)
    with wave.open(str(wav_path), "rb") as wf:
        assert wf.getframerate() == 16000
        assert wf.getnframes() == 1600

    verdict = evaluate_session("test_eval_001", store=store, use_heuristic_fallback=True)
    assert verdict.suitability_verdict == "SUITABLE"
    assert verdict.overall_score >= 75
    assert len(verdict.rule_by_rule_audit) == 2

    twiml = build_twiml_response("test_eval_001", base_url="https://demo.trycloudflare.com")
    assert "wss://demo.trycloudflare.com/ws/media-stream/test_eval_001" in twiml


def test_fastapi_endpoints() -> None:
    from fastapi.testclient import TestClient
    from backend.main import app

    client = TestClient(app)
    r_health = client.get("/health")
    assert r_health.status_code == 200 and r_health.json()["status"] == "ok"

    r_ui = client.get("/")
    assert r_ui.status_code == 200 and "Asaraf AI Voice Interviewer" in r_ui.text

    r_twiml = client.post("/twiml/test_api_001")
    assert r_twiml.status_code == 200 and "/ws/media-stream/test_api_001" in r_twiml.text

    # Verify telephony time_limit=330 is configured
    import inspect
    from backend import telephony
    assert "time_limit=MAX_CALL_DURATION_SECONDS" in inspect.getsource(telephony.initiate_outbound_call)
    assert telephony.MAX_CALL_DURATION_SECONDS == 330


def test_multiturn_gemini_receive_loop(tmp_dir: Path) -> None:
    import asyncio
    from types import SimpleNamespace
    from backend.gemini_live_agent import GeminiLiveSessionRunner

    store = LocalSessionStorage(root_dir=tmp_dir)
    store.init_or_resume_state(_make_sample_state("test_multiturn_001"))
    runner = GeminiLiveSessionRunner("test_multiturn_001", mode="direct", store=store)

    class FakeWS:
        async def send_text(self, text: str) -> None:
            pass

        async def send_bytes(self, data: bytes) -> None:
            pass

        async def close(self, code: int = 1000) -> None:
            pass

    class FakeLiveSession:
        def __init__(self) -> None:
            self.calls = 0

        async def receive(self):
            self.calls += 1
            if self.calls == 1:
                yield SimpleNamespace(
                    server_content=SimpleNamespace(
                        interrupted=False,
                        input_transcription=None,
                        output_transcription=SimpleNamespace(text="Hello Karthik, is my voice clear?"),
                        model_turn=None,
                        turn_complete=True,
                    ),
                    tool_call=None,
                )
            elif self.calls == 2:
                yield SimpleNamespace(
                    server_content=SimpleNamespace(
                        interrupted=False,
                        input_transcription=SimpleNamespace(text="Yes, very clear!"),
                        output_transcription=SimpleNamespace(text="Great, let's begin."),
                        model_turn=None,
                        turn_complete=True,
                    ),
                    tool_call=None,
                )
            else:
                return

    asyncio.run(runner._receive_from_gemini(FakeWS(), FakeLiveSession()))
    transcript = store.load_transcript("test_multiturn_001")
    speakers = [t.speaker for t in transcript]
    assert speakers == ["interviewer", "candidate", "interviewer"], f"Unexpected speakers: {speakers}"


def test_keyword_chain_and_exports(tmp_dir: Path) -> None:
    import csv
    from backend.exporter import CSV_HEADERS, export_session_outputs

    store = LocalSessionStorage(root_dir=tmp_dir)
    store.init_or_resume_state(_make_sample_state("test_kw_001"), is_resume=False)

    for q_idx in range(1, 6):
        res, hangup = execute_tool_call(
            "test_kw_001",
            "record_answer_and_keywords",
            {
                "question_number": q_idx,
                "main_keywords": [f"skill_{q_idx}", "CRM"],
                "short_summary": f"Answered question {q_idx} with concrete metrics.",
                "next_question_topic": f"Follow-up on skill_{q_idx}" if q_idx < 5 else "Reverse Q&A",
            },
            store,
        )
        assert res["ok"] and not hangup

    # Verify compact prompt contains WorkingMemory topic for off-topic re-anchoring
    state = store.load_state("test_kw_001")
    assert state is not None
    prompt = build_live_system_prompt(state)
    assert "Progress: 5/5 questions completed" in prompt
    assert "Reverse Q&A" in prompt

    res_qa, hangup = execute_tool_call(
        "test_kw_001",
        "finish_candidate_qa",
        {"candidate_questions": ["What are the working hours?"]},
        store,
    )
    assert res_qa["ok"] and not hangup

    res_end, hangup = execute_tool_call(
        "test_kw_001", "end_and_save_interview", {"candidate_confirmed": True}, store
    )
    assert res_end["ok"] and hangup

    store.append_transcript(
        "test_kw_001", TranscriptEntry(speaker="interviewer", text="Hello Karthik,")
    )
    store.append_transcript(
        "test_kw_001", TranscriptEntry(speaker="interviewer", text="tell me about yourself.")
    )
    store.append_transcript(
        "test_kw_001", TranscriptEntry(speaker="candidate", text="I used CRM for 60 calls daily.")
    )

    verdict = evaluate_session("test_kw_001", store=store, use_heuristic_fallback=True)
    assert verdict.suitability_verdict == "SUITABLE"

    txt_path, csv_path = export_session_outputs("test_kw_001", duration_seconds=295, store=store)
    txt_content = txt_path.read_text(encoding="utf-8")
    assert "Interviewer (Neha): Hello Karthik, tell me about yourself." in txt_content
    assert "Candidate (Karthik): I used CRM for 60 calls daily." in txt_content
    assert "skill_1" in txt_content

    with open(csv_path, "r", encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    assert rows[0] == CSV_HEADERS
    assert len(rows) == 2
    assert rows[1][1] == "test_kw_001"
    assert rows[1][5] == "295"
    assert rows[1][10] == "SUITABLE"


def main() -> None:
    tmp_dir = Path(tempfile.mkdtemp(prefix="asaraf_test_"))
    try:
        test_audio_resampling_and_noise_gate()
        test_checkpoint_recovery_and_tools(tmp_dir)
        test_wav_recording_twiml_and_verdict(tmp_dir)
        test_fastapi_endpoints()
        test_multiturn_gemini_receive_loop(tmp_dir)
        test_keyword_chain_and_exports(tmp_dir)
        print("ALL OFFLINE TESTS PASSED")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
