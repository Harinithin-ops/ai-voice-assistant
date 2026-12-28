# VoiceAI Pro

VoiceAI Pro runs on a Windows desktop with Next.js 16, TypeScript and FastAPI. Use typed commands, Vosk for short English commands, or faster-whisper for recordings. Question answering retrieves English Wikipedia excerpts online and summarizes them locally.

## Deploy the web app to Vercel

Hosted mode uses standard Next.js functions. It needs no custom server, Python, SQLite, Ollama or connection to a PC. Apps, volume, power controls, Vosk and other Python commands are available in the local version only. Local power commands still require confirmation.

1. Create or select a Firebase project. Register a web app and enable the sign-in providers used by the app under Authentication. Copy its public web configuration using the field names in [.env.example](.env.example). Set NEXT_PUBLIC_FIREBASE_PROJECT_ID explicitly. Firebase Admin uses the same project ID to verify ID tokens on the server. No service-account private key is needed for this check.
2. Create a Groq API key and one Upstash Redis database. Use the writable REST token. All instances of the same deployment should use the same database. Use separate credentials for untrusted previews or leave online AI disabled there.
3. After approving publication, import the repository into Vercel. Select the repository root, Next.js preset and Node.js 24. Use the install and build commands in vercel.json. Leave output directory and start command at their framework defaults. Do not run server.mjs or the Python backend on Vercel.
4. In Project Settings → Environment Variables set VOICEAI_HOSTED to 1, add the Firebase public web fields, and mark GROQ_API_KEY, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN as server-side sensitive values. Set them only for intended environments. Never upload .env.local, BACKEND_TOKEN, BACKEND_URL or desktop model settings. The automatic VERCEL=1 flag also disables local access.
5. Under Firebase Console → Authentication → Settings → Authorized domains add the exact production hostname, such as your-project.vercel.app, and any custom domain. Add only trusted preview hostnames individually. Use hostnames without a scheme or path. Keep localhost authorized for development. Keep the Firebase web app's authDomain setting from Firebase.
6. Deploy after approval. Redeploy after changing environment variables. Sign in over HTTPS, ask a question, then select Groq Whisper and record a short phrase. Check source links, transcription and the local-only message for an app command. A direct unauthenticated request to an online AI endpoint should return 401.

## Online AI and privacy

Setting GROQ_API_KEY enables online AI even during local development. Search sends question text to English Wikipedia. For grounded answers, the server sends the question and selected excerpts to Groq (openai/gpt-oss-20b). Groq Whisper sends the recording to Groq (whisper-large-v3-turbo) when you stop recording, before you approve the transcript. Audio uploads are limited to 4 MiB. Browser speech can use your browser vendor’s service. Turning off saved history does not prevent these transfers.

The server verifies a Firebase bearer ID token before online search or transcription. The web-search, process-command question path and speech-to-text endpoints share 10 requests per verified user in a 60-second window starting with the first request. Upstash stores a short-lived counter keyed by a hash of the project and user IDs. Missing verification or store configuration blocks online AI. HTTP 429 distinguishes the app limit from Groq quota errors. When Groq cannot answer, the assistant displays the extractive summary if available. A quota response includes that summary alongside the warning.

Leave GROQ_API_KEY unset for local Ollama and faster-whisper. Hosted mode without a key provides extractive search and disables recorded transcription. The local desktop service remains loopback-only. Do not tunnel it to the web.

After building, run `node tests/hosted.mjs` to check the hosted app without Python, Ollama or real cloud credentials. Run `npm test` for mocked Firebase, Redis and Groq tests.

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

## Using the local assistant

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
