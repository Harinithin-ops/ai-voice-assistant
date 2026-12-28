import { hosted } from "@/lib/hosting"
import { authorizeGroq, groq, quotaMessage } from "@/lib/groq"
import { backendFetch } from "@/lib/backend"
import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  const online = Boolean(process.env.GROQ_API_KEY)
  if (online) {
    const rejection = await authorizeGroq(request)
    if (rejection) return rejection
  }
  try {
    const formData = await request.formData()
    const audioFile = formData.get("audio") as File

    if (!(audioFile instanceof File) || !audioFile.size || !audioFile.type.startsWith("audio/")) {
      return NextResponse.json({ error: "Audio required" }, { status: 400 })
    }
    if (audioFile.size > 4 * 1024 * 1024) {
      return NextResponse.json({ error: "Recording too long" }, { status: 413 })
    }
    const audio = new FormData()
    if (online) {
      audio.append("file", audioFile, "recording.webm")
      audio.append("model", "whisper-large-v3-turbo")
      const result = await groq("audio/transcriptions", audio)
      if (result.status === 429) return NextResponse.json({ error: quotaMessage }, { status: 429 })
      if (!result.ok) throw new Error("Transcription unavailable")
      const transcript = (await result.json()).text?.trim()
      if (!transcript) return NextResponse.json({ error: "No speech detected" }, { status: 422 })
      return NextResponse.json({ transcript, method: "whisper" })
    }
    if (hosted()) return NextResponse.json({ error: "Online transcription is not configured." }, { status: 503 })
    audio.append("audio", audioFile)
    const result = await backendFetch("speech-to-text", {
      method: "POST", body: audio, signal: AbortSignal.timeout(120000)
    })
    const data = await result.json()
    if (!result.ok) return NextResponse.json({ error: data.detail || "Transcription failed" }, { status: result.status })
    return NextResponse.json({ transcript: data.transcript, method: "whisper" })
  } catch {
    return NextResponse.json({ error: online ? "Online transcription unavailable" : "Local transcription unavailable" }, { status: 503 })
  }
}
