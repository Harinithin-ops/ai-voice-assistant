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
    const key = process.env.GEMINI_API_KEY
    if (!key) return NextResponse.json({ error: "Gemini is not configured" }, { status: 503 })
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash"
    const result = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [
        { text: "Transcribe only the spoken words verbatim. Return empty text for silence." },
        { inlineData: { mimeType: audioFile.type, data: Buffer.from(await audioFile.arrayBuffer()).toString("base64") } }
      ] }] }),
      signal: AbortSignal.timeout(30000)
    })
    if (!result.ok) return NextResponse.json({ error: "Transcription service unavailable" }, { status: 502 })
    const transcript = (await result.json()).candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    if (!transcript) return NextResponse.json({ error: "No speech detected" }, { status: 422 })
    return NextResponse.json({ transcript, method: "gemini-api" })
  } catch {
    return NextResponse.json({ error: "Transcription failed" }, { status: 502 })
  }
}
