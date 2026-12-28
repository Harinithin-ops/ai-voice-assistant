import { backendFetch } from "@/lib/backend"
import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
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
    audio.append("audio", audioFile)
    const result = await backendFetch("speech-to-text", {
      method: "POST", body: audio, signal: AbortSignal.timeout(120000)
    })
    const data = await result.json()
    if (!result.ok) return NextResponse.json({ error: data.detail || "Transcription failed" }, { status: result.status })
    return NextResponse.json({ transcript: data.transcript, method: "whisper" })
  } catch {
    return NextResponse.json({ error: "Local transcription unavailable" }, { status: 503 })
  }
}
