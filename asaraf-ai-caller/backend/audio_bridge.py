"""Stateful 8kHz u-law <-> 16kHz/24kHz PCM audio bridge with noise gating."""

from __future__ import annotations

try:
    import audioop  # Python <= 3.12 stdlib
except ImportError:  # pragma: no cover
    import audioop_lts as audioop  # type: ignore[no-redef]

from typing import Optional


TWILIO_ULAW_FRAME_BYTES = 160  # 20ms @ 8kHz 8-bit u-law


class StatefulAudioBridge:
    """Maintains persistent ratecv filter state per call to prevent clicks and drift."""

    def __init__(self, noise_gate_rms: int = 80) -> None:
        self._in_ratecv_state: Optional[tuple] = None
        self._out_ratecv_state: Optional[tuple] = None
        self._noise_gate_rms = noise_gate_rms

    def reset(self) -> None:
        self._in_ratecv_state = None
        self._out_ratecv_state = None

    def apply_noise_gate(self, pcm16: bytes) -> bytes:
        """Attenuate low-level fan/line static below RMS threshold."""
        if not pcm16 or self._noise_gate_rms <= 0:
            return pcm16
        rms = audioop.rms(pcm16, 2)
        if rms < self._noise_gate_rms:
            return b"\x00" * len(pcm16)
        return pcm16

    def ulaw_8k_to_pcm_16k(self, ulaw_bytes: bytes, gate_noise: bool = True) -> bytes:
        """Convert Twilio 8kHz 8-bit u-law to Gemini Live 16kHz 16-bit signed PCM."""
        if not ulaw_bytes:
            return b""
        pcm_8k = audioop.ulaw2lin(ulaw_bytes, 2)
        if gate_noise:
            pcm_8k = self.apply_noise_gate(pcm_8k)
        pcm_16k, self._in_ratecv_state = audioop.ratecv(
            pcm_8k, 2, 1, 8000, 16000, self._in_ratecv_state
        )
        return pcm_16k

    def pcm_24k_to_ulaw_8k(self, pcm_24k: bytes) -> bytes:
        """Convert Gemini Live 24kHz 16-bit PCM to Twilio 8kHz 8-bit u-law."""
        if not pcm_24k:
            return b""
        pcm_8k, self._out_ratecv_state = audioop.ratecv(
            pcm_24k, 2, 1, 24000, 8000, self._out_ratecv_state
        )
        return audioop.lin2ulaw(pcm_8k, 2)

    def pcm_24k_to_pcm_16k(self, pcm_24k: bytes) -> bytes:
        """Downsample 24kHz AI output PCM to 16kHz for unified WAV recording."""
        if not pcm_24k:
            return b""
        pcm_16k, _ = audioop.ratecv(pcm_24k, 2, 1, 24000, 16000, None)
        return pcm_16k

    @staticmethod
    def chunk_ulaw_frames(ulaw_bytes: bytes, frame_size: int = TWILIO_ULAW_FRAME_BYTES) -> list[bytes]:
        """Split u-law stream into 20ms (160-byte) packets for Twilio Media Streams."""
        return [ulaw_bytes[i : i + frame_size] for i in range(0, len(ulaw_bytes), frame_size)]
