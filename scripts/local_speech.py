"""Offline, one-command recognizer for 16 kHz mono PCM from the local web app."""
import asyncio
import json
import os
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()
MODEL = Path(os.getenv("VOSK_MODEL_PATH") or Path(__file__).resolve().parents[1] /
             ".venv/voice-models/vosk-model-small-en-us-0.15")
COMMANDS = {f"{action} computer": f"{action} computer" for action in ("sleep", "shutdown", "shut down", "restart", "lock")}
for target in ("calculator", "notepad", "calculator and notepad"):
    for verb in ("open", "launch", "start"):
        for article in ("", "the "):
            COMMANDS[f"{verb} {article}{target}"] = "open " + target
for direction, verb in (("up", "increase"), ("down", "decrease")):
    for phrase in (f"volume {direction}", f"turn volume {direction}", f"turn the volume {direction}",
                   f"turn {direction} the volume", f"turn {direction} volume", f"{verb} volume", f"{verb} the volume"):
        COMMANDS[phrase] = "volume " + direction
COMMANDS.update({"mute volume": "mute", "volume off": "mute", "volume on": "unmute",
                 "mute": "mute", "un mute": "unmute", "un mute volume": "unmute"})
units = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
numbers = dict(enumerate(units))
for i, name in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split(), 2):
    for digit in range(10):
        numbers[10*i + digit] = name + (" " + units[digit] if digit else "")
numbers[100] = "one hundred"
for n, words in numbers.items():
    COMMANDS["set volume to " + words + " percent"] = f"set volume to {n} percent"


@lru_cache(maxsize=1)
def load_model():
    from vosk import Model, SetLogLevel
    SetLogLevel(-1)
    return Model(str(MODEL))


def recognizer(question=False):
    from vosk import KaldiRecognizer
    rec = (KaldiRecognizer(load_model(), 16000) if question else
           KaldiRecognizer(load_model(), 16000, json.dumps([*COMMANDS, "[unk]"])))
    rec.SetWords(True)
    return rec


def parse_result(result):
    text = result.get("text", "")
    words = result.get("result", [])
    if text not in COMMANDS or not words:
        return None
    score = min(word.get("conf", 0) for word in words)
    duration = words[-1]["end"] - words[0]["start"]
    if duration < 0.25:
        return None
    # Numeric levels and single-word matches always need explicit review.
    return {"command": COMMANDS[text], "confidence": score,
            "confirm": score < 0.80 or len(words) == 1 or text.startswith("set ")}


@router.websocket("/api/local-speech")
async def listen(socket: WebSocket):
    if socket.headers.get("origin") not in {"http://localhost:3000", "http://127.0.0.1:3000"}:
        await socket.close(code=1008)
        return
    await socket.accept()
    try:
        if not MODEL.is_dir():
            await socket.send_json({"error": "Local model missing. Run scripts/setup-speech.ps1."})
            return
        question = socket.query_params.get("mode") == "question"
        rec = await asyncio.to_thread(recognizer, question)
        await socket.send_json({"ready": True})
        previous = ""
        size = 0
        while size < 32000 * 30:
            audio = await asyncio.wait_for(socket.receive_bytes(), 12)
            if not audio or len(audio) > 16000 or len(audio) % 2:
                break
            size += len(audio)
            if await asyncio.to_thread(rec.AcceptWaveform, audio):
                decoded = json.loads(rec.Result())
                if question and decoded.get("text"):
                    # Question mode only fills an editable draft. It cannot run desktop actions.
                    await socket.send_json({"command": decoded["text"], "confidence": 0, "confirm": True})
                    return
                result = parse_result(decoded)
                if result:
                    await socket.send_json(result)
                    return
                previous = ""
                await socket.send_json({"partial": ""})
            else:
                partial = json.loads(rec.PartialResult()).get("partial", "")
                if partial != previous:
                    previous = partial
                    await socket.send_json({"partial": partial.replace("[unk]", "").strip()})
        await socket.send_json({"error": "No clear command matched. Start listening and try again."})
    except WebSocketDisconnect:
        return
    except asyncio.TimeoutError:
        await socket.send_json({"error": "Microphone input timed out. Check the input device."})
    except (ImportError, RuntimeError, OSError, ValueError):
        await socket.send_json({"error": "Local recognition failed. Check the model and restart the desktop service."})
    finally:
        try:
            await socket.close()
        except (RuntimeError, WebSocketDisconnect):
            pass
