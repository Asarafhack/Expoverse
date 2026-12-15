"""FastAPI server for outbound PSTN calls, direct browser calls, and Admin Sandbox UI."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Response, WebSocket
from fastapi.responses import FileResponse, HTMLResponse

from backend.config import FRONTEND_DIR, PUBLIC_BASE_URL
from backend.evaluator import evaluate_session
from backend.gemini_live_agent import GeminiLiveSessionRunner
from backend.schemas import OutboundCallRequest, SessionState
from backend.storage import storage
from backend.telephony import build_twiml_response, initiate_outbound_call

app = FastAPI(
    title="Asaraf AI Outbound Voice Interviewer & Telecaller",
    version="1.0.0",
)


@app.get("/", response_class=HTMLResponse)
async def serve_admin_ui() -> HTMLResponse:
    index_file = FRONTEND_DIR / "index.html"
    if not index_file.exists():
        return HTMLResponse("<h1>Admin UI not found</h1>", status_code=404)
    return HTMLResponse(index_file.read_text(encoding="utf-8"))


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "public_base_url": PUBLIC_BASE_URL}


@app.post("/api/call/outbound")
async def trigger_outbound_call(req: OutboundCallRequest) -> dict:
    """Initialize or resume SessionState and trigger PSTN outbound call or direct WS session."""
    state: SessionState = storage.init_or_resume_state(req.state, is_resume=req.is_resume)

    if req.mode == "direct":
        return {
            "session_id": state.session_id,
            "mode": "direct",
            "is_reconnect": state.is_reconnect(),
            "remaining_rules": [r.id for r in state.remaining_rules()],
            "ws_url": f"/ws/direct-call/{state.session_id}",
            "state": state.model_dump(mode="json"),
        }

    try:
        call_info = initiate_outbound_call(state.session_id, state.candidate_phone)
    except Exception as exc:
        state.status = "failed"
        storage.save_state(state)
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    state.call_sid = call_info.get("call_sid")
    state.status = "ringing"
    storage.save_state(state)
    return {
        "session_id": state.session_id,
        "mode": "pstn",
        "is_reconnect": state.is_reconnect(),
        "remaining_rules": [r.id for r in state.remaining_rules()],
        "call": call_info,
    }


@app.api_route("/twiml/{session_id}", methods=["GET", "POST"])
async def twiml_webhook(session_id: str) -> Response:
    """Return TwiML instructing Twilio to open a bidirectional Media Stream."""
    xml = build_twiml_response(session_id)
    return Response(content=xml, media_type="application/xml")


@app.websocket("/ws/media-stream/{session_id}")
async def twilio_media_stream(websocket: WebSocket, session_id: str) -> None:
    runner = GeminiLiveSessionRunner(session_id=session_id, mode="twilio", store=storage)
    await runner.run(websocket)


@app.websocket("/ws/direct-call/{session_id}")
async def direct_browser_call(websocket: WebSocket, session_id: str) -> None:
    runner = GeminiLiveSessionRunner(session_id=session_id, mode="direct", store=storage)
    await runner.run(websocket)


@app.get("/api/sessions/{session_id}")
async def get_session_details(session_id: str) -> dict:
    state = storage.load_state(session_id)
    if state is None:
        raise HTTPException(status_code=404, detail="Session not found")
    transcript = storage.load_transcript(session_id)
    verdict = storage.load_verdict(session_id)
    has_audio = storage.recording_path(session_id).exists()
    return {
        "state": state.model_dump(mode="json"),
        "transcript": [t.model_dump(mode="json") for t in transcript],
        "verdict": verdict.model_dump(mode="json") if verdict else None,
        "has_audio": has_audio,
    }


@app.post("/api/sessions/{session_id}/evaluate")
async def run_evaluation(session_id: str) -> dict:
    try:
        verdict = evaluate_session(session_id, store=storage)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return verdict.model_dump(mode="json")


@app.get("/api/sessions/{session_id}/audio")
async def get_session_audio(session_id: str) -> FileResponse:
    wav_path = storage.recording_path(session_id)
    if not wav_path.exists():
        raise HTTPException(status_code=404, detail="Recording not available yet")
    return FileResponse(path=wav_path, media_type="audio/wav", filename=f"{session_id}.wav")


@app.get("/api/sessions/{session_id}/transcript.txt")
async def download_conversation_txt(session_id: str) -> FileResponse:
    txt_path = storage.session_dir(session_id) / "conversation.txt"
    if not txt_path.exists():
        raise HTTPException(status_code=404, detail="Conversation transcript not available yet")
    return FileResponse(
        path=txt_path,
        media_type="text/plain; charset=utf-8",
        filename=f"{session_id}_conversation.txt",
    )


@app.get("/api/exports/master.csv")
async def download_master_csv() -> FileResponse:
    csv_path = storage.root_dir / "interviews_master.csv"
    if not csv_path.exists():
        raise HTTPException(status_code=404, detail="Master CSV has no completed interviews yet")
    return FileResponse(
        path=csv_path,
        media_type="text/csv; charset=utf-8",
        filename="interviews_master.csv",
    )
