import os
from functools import lru_cache
from io import BytesIO
from threading import Lock

from fastapi import HTTPException, UploadFile

lock = Lock()


@lru_cache(maxsize=1)
def model():
    from faster_whisper import WhisperModel
    return WhisperModel(os.getenv("WHISPER_MODEL") or "small", device="cpu", compute_type="int8")


def transcribe(audio: UploadFile):
    data = audio.file.read(4 * 1024 * 1024 + 1)
    if len(data) > 4 * 1024 * 1024:
        raise HTTPException(413, "Recording too long")
    if not data or not (audio.content_type or "").startswith("audio/"):
        raise HTTPException(400, "Audio required")
    with lock:
        try:
            recognizer = model()
        except Exception as exc:
            raise HTTPException(503, "Local speech model unavailable") from exc
        try:
            segments, _ = recognizer.transcribe(BytesIO(data), vad_filter=True)
            text = " ".join(segment.text.strip() for segment in segments).strip()
        except Exception as exc:
            raise HTTPException(422, "Cannot transcribe recording") from exc
    if not text:
        raise HTTPException(422, "No speech detected")
    return {"transcript": text, "method": "whisper"}
