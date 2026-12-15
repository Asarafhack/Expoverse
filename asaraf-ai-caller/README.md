# Asaraf Academy / Asaraf Pvt Ltd — Outbound AI Voice Interviewer & Telecaller

Full-duplex outbound voice AI interviewer built with **FastAPI**, **Gemini Live API (`gemini-3.8-live`)**, and **Twilio / Exotel Media Streams**.

## Quick Start (Windows PowerShell)

1. **Create virtual environment & install dependencies**
   ```powershell
   cd c:\Users\ADMIN\Music\Asaraf\expo\asaraf-ai-caller
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. **Configure environment variables**
   ```powershell
   Copy-Item .env.example .env
   # Edit .env with GEMINI_API_KEY, TWILIO_* credentials, and PUBLIC_BASE_URL
   ```

3. **Expose local port 8000 for PSTN phone calls**
   ```powershell
   cloudflared tunnel --url http://localhost:8000
   # Copy the https://xxxx.trycloudflare.com URL into PUBLIC_BASE_URL in .env
   ```

4. **Start the FastAPI server**
   ```powershell
   uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
   ```

5. **Open Admin Sandbox UI**
   Visit `http://localhost:8000` to edit `SessionState` JSON, trigger an outbound PSTN call (`Call Phone Now`), test zero-cost browser mic calling (`Test Direct Mic Call`), resume dropped calls, listen to `recording.wav`, and inspect `verdict.json`.
