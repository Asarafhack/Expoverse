"""Full-duplex Gemini Live WebSocket bridge for Twilio Media Streams & Direct Browser Calls."""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from typing import Any, Optional

from fastapi import WebSocket, WebSocketDisconnect
from google import genai
from google.genai import types

from backend.audio_bridge import StatefulAudioBridge, audioop
from backend.config import GEMINI_API_KEY, GEMINI_LIVE_API_VERSION, GEMINI_LIVE_MODEL
from backend.evaluator import evaluate_session
from backend.exporter import export_session_outputs
from backend.prompts import GEMINI_LIVE_TOOLS, build_live_system_prompt
from backend.schemas import SessionState, TranscriptEntry
from backend.storage import LocalSessionStorage, storage as default_storage

logger = logging.getLogger("asaraf.live")


def execute_tool_call(
    session_id: str,
    name: str,
    args: dict[str, Any],
    store: LocalSessionStorage = default_storage,
) -> tuple[dict[str, Any], bool]:
    """Execute a Gemini Live function call deterministically and return (result, should_hangup)."""
    if name == "update_speaking_pace":
        pace = str(args.get("pace", "normal")).lower()
        state = store.update_speaking_pace(session_id, pace)
        return {"ok": True, "speaking_pace": state.speaking_pace}, False

    if name == "record_answer_and_keywords":
        q_num = int(args.get("question_number", 1))
        keywords = [str(k) for k in (args.get("main_keywords") or [])]
        summary = str(args.get("short_summary", ""))
        next_topic = args.get("next_question_topic")
        state = store.record_answer_and_keywords(
            session_id,
            question_number=q_num,
            main_keywords=keywords,
            short_summary=summary,
            next_question_topic=str(next_topic) if next_topic else None,
        )
        wm = state.get_working_memory()
        return {
            "ok": True,
            "questions_asked": wm.questions_asked,
            "max_questions": wm.max_questions,
            "captured_keywords": wm.captured_keywords,
        }, False

    if name == "finish_candidate_qa":
        questions = [str(q) for q in (args.get("candidate_questions") or [])]
        state = store.finish_candidate_qa(session_id, questions)
        return {"ok": True, "current_stage": state.checkpoint.current_stage}, False

    if name == "mark_rule_complete":
        rule_id = str(args.get("rule_id", ""))
        summary = str(args.get("verified_summary", ""))
        state = store.mark_rule_complete(session_id, rule_id, summary)
        remaining = [r.id for r in state.remaining_rules()]
        return {
            "ok": True,
            "completed_rule_id": rule_id,
            "remaining_rule_ids": remaining,
            "current_stage": state.checkpoint.current_stage,
        }, False

    if name == "mark_roleplay_complete":
        notes = str(args.get("roleplay_notes", ""))
        state = store.mark_roleplay_complete(session_id, notes)
        return {"ok": True, "current_stage": state.checkpoint.current_stage}, False

    if name == "end_and_save_interview":
        confirmed = bool(args.get("candidate_confirmed", False))
        if not confirmed:
            return {
                "ok": False,
                "error": "Candidate has not explicitly confirmed ending the call.",
            }, False
        store.mark_end_confirmed(session_id)
        return {"ok": True, "status": "completed"}, True

    return {"ok": False, "error": f"Unknown tool: {name}"}, False


class GeminiLiveSessionRunner:
    """Bridges either Twilio Media Streams or Direct Browser WebSocket to Gemini Live."""

    def __init__(
        self,
        session_id: str,
        mode: str = "twilio",
        store: LocalSessionStorage = default_storage,
    ) -> None:
        self.session_id = session_id
        self.mode = mode  # "twilio" | "direct"
        self.store = store
        self.audio_bridge = StatefulAudioBridge()
        self.pcm_recording = bytearray()
        self.stream_sid: Optional[str] = None
        self.should_hangup = False
        self.call_started_at: float = time.monotonic()

    def _build_live_config(self, state: SessionState) -> types.LiveConnectConfig:
        return types.LiveConnectConfig(
            response_modalities=["AUDIO"],
            system_instruction=types.Content(
                parts=[types.Part.from_text(text=build_live_system_prompt(state))]
            ),
            tools=GEMINI_LIVE_TOOLS,
            input_audio_transcription=types.AudioTranscriptionConfig(),
            output_audio_transcription=types.AudioTranscriptionConfig(),
            realtime_input_config=types.RealtimeInputConfig(
                automatic_activity_detection=types.AutomaticActivityDetection(
                    silence_duration_ms=1200,
                )
            ),
        )

    async def run(self, websocket: WebSocket) -> None:
        await websocket.accept()
        state = self.store.load_state(self.session_id)
        if state is None:
            await websocket.close(code=1008, reason="Unknown session_id")
            return

        if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
            await websocket.send_json(
                {"type": "error", "message": "GEMINI_API_KEY is not configured in .env"}
            )
            await websocket.close(code=1011)
            return

        state.status = "in_progress"
        self.store.save_state(state)

        client = genai.Client(
            api_key=GEMINI_API_KEY,
            http_options={"api_version": GEMINI_LIVE_API_VERSION},
        )
        config = self._build_live_config(state)

        try:
            async with client.aio.live.connect(
                model=GEMINI_LIVE_MODEL, config=config
            ) as live_session:
                # Trigger initial greeting / reconnect prompt
                await live_session.send_client_content(
                    turns=types.Content(
                        role="user",
                        parts=[
                            types.Part.from_text(
                                text="Call connected. Begin Stage 0 now."
                            )
                        ],
                    ),
                    turn_complete=True,
                )

                recv_task = asyncio.create_task(
                    self._receive_from_client(websocket, live_session)
                )
                send_task = asyncio.create_task(
                    self._receive_from_gemini(websocket, live_session)
                )
                done, pending = await asyncio.wait(
                    {recv_task, send_task}, return_when=asyncio.FIRST_COMPLETED
                )
                for task in pending:
                    task.cancel()
                for task in done:
                    exc = task.exception()
                    if exc and not isinstance(exc, WebSocketDisconnect):
                        logger.warning("Session task ended with error: %s", exc)
        finally:
            await self._finalize_session()

    async def _receive_from_client(self, websocket: WebSocket, live_session: Any) -> None:
        chunk_count = 0
        try:
            while not self.should_hangup:
                if self.mode == "twilio":
                    raw_msg = await websocket.receive_text()
                    event = json.loads(raw_msg)
                    evt_type = event.get("event")
                    if evt_type == "start":
                        self.stream_sid = event.get("start", {}).get("streamSid")
                    elif evt_type == "media":
                        payload_b64 = event.get("media", {}).get("payload", "")
                        if payload_b64:
                            ulaw_bytes = base64.b64decode(payload_b64)
                            pcm_16k = self.audio_bridge.ulaw_8k_to_pcm_16k(ulaw_bytes)
                            if pcm_16k:
                                self.pcm_recording.extend(pcm_16k)
                                chunk_count += 1
                                if chunk_count % 50 == 0:
                                    rms = audioop.rms(pcm_16k, 2)
                                    logger.info(
                                        "[AUDIO IN] session=%s mode=twilio chunks=%d bytes=%d rms=%d",
                                        self.session_id,
                                        chunk_count,
                                        len(pcm_16k),
                                        rms,
                                    )
                                await live_session.send_realtime_input(
                                    audio=types.Blob(data=pcm_16k, mime_type="audio/pcm;rate=16000")
                                )
                    elif evt_type == "stop":
                        break
                else:
                    msg = await websocket.receive()
                    if msg.get("type") == "websocket.disconnect":
                        break
                    pcm_bytes = msg.get("bytes")
                    if pcm_bytes:
                        self.pcm_recording.extend(pcm_bytes)
                        chunk_count += 1
                        if chunk_count % 50 == 0:
                            rms = audioop.rms(pcm_bytes, 2)
                            logger.info(
                                "[AUDIO IN] session=%s mode=direct chunks=%d bytes=%d rms=%d",
                                self.session_id,
                                chunk_count,
                                len(pcm_bytes),
                                rms,
                            )
                        await live_session.send_realtime_input(
                            audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                        )
                    elif msg.get("text"):
                        data = json.loads(msg["text"])
                        if data.get("type") == "stop":
                            break
        except WebSocketDisconnect:
            pass

    async def _receive_from_gemini(self, websocket: WebSocket, live_session: Any) -> None:
        while not self.should_hangup:
            turn_received = False
            async for response in live_session.receive():
                turn_received = True
                server_content = getattr(response, "server_content", None)
                if server_content:
                    if getattr(server_content, "interrupted", False):
                        if self.mode == "twilio" and self.stream_sid:
                            await websocket.send_text(
                                json.dumps({"event": "clear", "streamSid": self.stream_sid})
                            )
                        elif self.mode == "direct":
                            await websocket.send_text(json.dumps({"type": "interrupted"}))

                    in_trans = getattr(server_content, "input_transcription", None)
                    if in_trans and getattr(in_trans, "text", None):
                        self.store.append_transcript(
                            self.session_id,
                            TranscriptEntry(speaker="candidate", text=in_trans.text.strip()),
                        )

                    out_trans = getattr(server_content, "output_transcription", None)
                    if out_trans and getattr(out_trans, "text", None):
                        self.store.append_transcript(
                            self.session_id,
                            TranscriptEntry(speaker="interviewer", text=out_trans.text.strip()),
                        )

                    model_turn = getattr(server_content, "model_turn", None)
                    if model_turn and getattr(model_turn, "parts", None):
                        for part in model_turn.parts:
                            inline = getattr(part, "inline_data", None)
                            if inline and getattr(inline, "data", None):
                                await self._send_audio_to_client(websocket, inline.data)

                    if getattr(server_content, "turn_complete", False) and self.should_hangup:
                        await asyncio.sleep(0.6)
                        await websocket.close(code=1000)
                        return

                tool_call = getattr(response, "tool_call", None)
                if tool_call and getattr(tool_call, "function_calls", None):
                    fn_responses: list[types.FunctionResponse] = []
                    for fc in tool_call.function_calls:
                        args = dict(fc.args) if fc.args else {}
                        result, hangup = execute_tool_call(
                            self.session_id, fc.name, args, store=self.store
                        )
                        if hangup:
                            self.should_hangup = True
                        fn_responses.append(
                            types.FunctionResponse(id=fc.id, name=fc.name, response=result)
                        )
                    await live_session.send_tool_response(function_responses=fn_responses)

            if not turn_received:
                break

    async def _send_audio_to_client(self, websocket: WebSocket, pcm_24k: bytes) -> None:
        pcm_16k = self.audio_bridge.pcm_24k_to_pcm_16k(pcm_24k)
        self.pcm_recording.extend(pcm_16k)

        if self.mode == "twilio":
            if not self.stream_sid:
                return
            ulaw = self.audio_bridge.pcm_24k_to_ulaw_8k(pcm_24k)
            for chunk in self.audio_bridge.chunk_ulaw_frames(ulaw):
                payload = base64.b64encode(chunk).decode("ascii")
                await websocket.send_text(
                    json.dumps(
                        {
                            "event": "media",
                            "streamSid": self.stream_sid,
                            "media": {"payload": payload},
                        }
                    )
                )
        else:
            await websocket.send_bytes(pcm_24k)

    async def _finalize_session(self) -> None:
        duration_seconds = max(1, int(round(time.monotonic() - self.call_started_at)))
        if self.pcm_recording:
            self.store.save_wav(self.session_id, bytes(self.pcm_recording), sample_rate=16000)
        transcript = self.store.load_transcript(self.session_id)
        state = self.store.load_state(self.session_id)
        if state and (transcript or state.checkpoint.end_confirmed):
            try:
                evaluate_session(self.session_id, store=self.store)
            except Exception as exc:
                logger.exception("Post-call evaluation failed: %s", exc)
            try:
                export_session_outputs(
                    self.session_id,
                    duration_seconds=duration_seconds,
                    store=self.store,
                )
            except Exception as exc:
                logger.exception("Post-call export failed: %s", exc)
