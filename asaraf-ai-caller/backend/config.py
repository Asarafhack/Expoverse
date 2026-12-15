"""Centralized configuration and directory initialization."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SESSIONS_DIR = BASE_DIR / "sessions"
SESSIONS_DIR.mkdir(parents=True, exist_ok=True)

FRONTEND_DIR = BASE_DIR / "frontend"

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_LIVE_MODEL: str = os.getenv("GEMINI_LIVE_MODEL", "gemini-3.8-live")
GEMINI_LIVE_API_VERSION: str = os.getenv("GEMINI_LIVE_API_VERSION", "v1alpha")
GEMINI_EVAL_MODEL: str = os.getenv("GEMINI_EVAL_MODEL", "gemini-3.5-flash-lite")

TELEPHONY_PROVIDER: str = os.getenv("TELEPHONY_PROVIDER", "twilio").lower()

TWILIO_ACCOUNT_SID: str = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN: str = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM_NUMBER: str = os.getenv("TWILIO_FROM_NUMBER", "")

EXOTEL_SID: str = os.getenv("EXOTEL_SID", "")
EXOTEL_API_KEY: str = os.getenv("EXOTEL_API_KEY", "")
EXOTEL_API_TOKEN: str = os.getenv("EXOTEL_API_TOKEN", "")
EXOTEL_CALLER_ID: str = os.getenv("EXOTEL_CALLER_ID", "")
EXOTEL_APP_ID: str = os.getenv("EXOTEL_APP_ID", "")

PUBLIC_BASE_URL: str = os.getenv("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")
MAX_CALL_DURATION_SECONDS: int = int(os.getenv("MAX_CALL_DURATION_SECONDS", "330"))
