"""Outbound telephony dialer (Twilio / Exotel / Simulator) and TwiML builder."""

from __future__ import annotations

from urllib.parse import urlparse
import uuid
import httpx
from twilio.rest import Client as TwilioClient

from backend.config import (
    EXOTEL_API_KEY,
    EXOTEL_API_TOKEN,
    EXOTEL_APP_ID,
    EXOTEL_CALLER_ID,
    EXOTEL_SID,
    MAX_CALL_DURATION_SECONDS,
    PUBLIC_BASE_URL,
    TELEPHONY_PROVIDER,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
)


def build_ws_stream_url(session_id: str, base_url: str = PUBLIC_BASE_URL) -> str:
    """Convert PUBLIC_BASE_URL (http/https) to wss/ws WebSocket media stream URL."""
    parsed = urlparse(base_url)
    scheme = "wss" if parsed.scheme == "https" else "ws"
    host = parsed.netloc or "localhost:8000"
    return f"{scheme}://{host}/ws/media-stream/{session_id}"


def build_twiml_response(session_id: str, base_url: str = PUBLIC_BASE_URL) -> str:
    """Return TwiML connecting the answered call to FastAPI's bidirectional WebSocket."""
    stream_url = build_ws_stream_url(session_id, base_url=base_url)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        "<Connect>"
        f'<Stream url="{stream_url}">'
        f'<Parameter name="session_id" value="{session_id}" />'
        "</Stream>"
        "</Connect>"
        "</Response>"
    )


def initiate_outbound_call(session_id: str, to_phone: str) -> dict[str, str]:
    """Place an outbound PSTN call via the configured provider."""
    provider = TELEPHONY_PROVIDER

    if provider == "simulator":
        return {
            "provider": "simulator",
            "call_sid": f"SIM_{uuid.uuid4().hex[:16]}",
            "status": "ringing",
            "stream_url": build_ws_stream_url(session_id),
        }

    if provider == "exotel":
        if not (EXOTEL_SID and EXOTEL_API_KEY and EXOTEL_API_TOKEN and EXOTEL_CALLER_ID):
            raise RuntimeError("Exotel credentials are not configured in .env")
        endpoint = f"https://api.exotel.com/v1/Accounts/{EXOTEL_SID}/Calls/connect.json"
        payload = {
            "From": to_phone,
            "CallerId": EXOTEL_CALLER_ID,
            "Url": f"http://my.exotel.com/{EXOTEL_SID}/exoml/start_voice/{EXOTEL_APP_ID}",
            "CustomField": session_id,
        }
        resp = httpx.post(
            endpoint,
            data=payload,
            auth=(EXOTEL_API_KEY, EXOTEL_API_TOKEN),
            timeout=15.0,
        )
        resp.raise_for_status()
        data = resp.json()
        sid = data.get("Call", {}).get("Sid", f"EXO_{uuid.uuid4().hex[:12]}")
        return {
            "provider": "exotel",
            "call_sid": sid,
            "status": "ringing",
            "stream_url": build_ws_stream_url(session_id),
        }

    # Default: Twilio outbound PSTN call
    if not (TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER):
        raise RuntimeError(
            "Twilio credentials missing in .env (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER)"
        )
    if "localhost" in PUBLIC_BASE_URL or "127.0.0.1" in PUBLIC_BASE_URL:
        raise RuntimeError(
            "PUBLIC_BASE_URL must be a public HTTPS tunnel (e.g. cloudflared/ngrok) for Twilio PSTN calls."
        )

    client = TwilioClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    twiml_url = f"{PUBLIC_BASE_URL}/twiml/{session_id}"
    call = client.calls.create(
        to=to_phone,
        from_=TWILIO_FROM_NUMBER,
        url=twiml_url,
        method="POST",
        time_limit=MAX_CALL_DURATION_SECONDS,
    )
    return {
        "provider": "twilio",
        "call_sid": call.sid,
        "status": call.status or "queued",
        "twiml_url": twiml_url,
        "max_duration_seconds": MAX_CALL_DURATION_SECONDS,
    }
