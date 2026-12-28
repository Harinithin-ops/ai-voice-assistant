# VoiceAI Pro

VoiceAI Pro runs on a Windows desktop with Next.js 16, TypeScript and FastAPI. Use typed commands, Vosk for short English commands, or faster-whisper for recordings. Question answering retrieves English Wikipedia excerpts online and summarizes them locally.

## Windows setup

Use Node.js 24 with npm, Python 3.12 and PowerShell in the repository root. Install Ollama for Windows and start it for generated answers. Run these commands once.

```powershell
npm ci --legacy-peer-deps
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r scripts/requirements.txt
npm run setup:token
.\scripts\setup-speech.ps1
.\.venv\Scripts\python.exe -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"
ollama pull qwen3.5:4b
```

The setup downloads models. Keep the generated BACKEND_TOKEN in the ignored .env.local file. Never put it in a NEXT_PUBLIC variable. The frontend and backend read the same file. Restart both after changing it.

| Optional variable | Default |
| --- | --- |
| OLLAMA_MODEL | qwen3.5:4b |
| WHISPER_MODEL | small |
| VOSK_MODEL_PATH | .venv/voice-models/vosk-model-small-en-us-0.15 |

Run `npm run dev` in an interactive Windows session and open [VoiceAI Pro](http://localhost:3000). For production, run `npm run build`, then run `npm run dev:backend` and `npm start` in separate terminals. Use the packaged start scripts so the loopback server can forward the Vosk WebSocket. Keep both services local.

## Using the assistant

- Sign in, type a command and press Enter, or select a microphone mode. Allow microphone access when prompted.
- In Local desktop commands, wait for the listening prompt. Try “open calculator and notepad”, “volume up” or “set volume to fifty percent”. Vosk uses a limited English vocabulary. Ask a question lets you review the text before searching.
- In Local faster-whisper, stop recording to transcribe and review the result. Choose this mode or type for free-form requests. Browser speech and wake words may use the browser vendor's speech service.
- Sleep, shutdown, restart and lock require a separate Confirm click within 45 seconds. Cancel dismisses the prompt. Only registered apps and sites can be opened by name.
- Try “calculate 25 plus 18”, “what's the time?”, “set a timer for 30 seconds” or “set a reminder in 5 minutes to stretch”. Windows alerts require the backend to stay running. Restarting it clears pending alerts.
- Questions send text to English Wikipedia. Local ranking selects relevant excerpts and links. Ollama uses the excerpts with thinking disabled. If it fails, the assistant displays selected sentences. Check the links for accuracy. Live weather and news are unsupported. PDFs need selectable text and question marks.

## Storage

Account settings, sessions and saved command text use IndexedDB. Sign in and open Privacy to review or clear saved history. Clearing the current conversation only resets the on-screen list. Clearing site data removes local records. Data does not sync between browsers. Use separate browser profiles on shared computers. Display names and authentication remain with Firebase. Email and analytics preferences are stored locally only. The Python service retains its separate SQLite file.

## Tests

Run `npm test` and `.\.venv\Scripts\python.exe -B -m unittest discover -s tests`. After building, run `node tests/routes.mjs`. With both services running, run the following checks. The speech tests use synthesized audio and do not execute the transcripts.

```powershell
.\.venv\Scripts\python.exe -B tests/backend.py
powershell.exe -File tests/speech.ps1
powershell.exe -File tests/offline-speech.ps1
powershell.exe -File tests/whisper.ps1
```
