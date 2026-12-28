import { extractText } from "unpdf"
import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const pdfFile = formData.get("pdf") as File

    if (!(pdfFile instanceof File) || pdfFile.type !== "application/pdf") {
      return NextResponse.json({ error: "Select a PDF file." }, { status: 400 })
    }
    if (pdfFile.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "PDF must be under 10 MB." }, { status: 413 })
    }
    const { text } = await extractText(new Uint8Array(await pdfFile.arrayBuffer()))
    const questions = text.flatMap(page => page.replace(/\s+/g, " ").match(/[^?]+\?/g) ?? [])
      .map(question => question.trim()).filter(Boolean)
    if (!questions.length) {
      return NextResponse.json({ error: "No selectable text ending in a question mark found." }, { status: 422 })
    }
    return NextResponse.json({ questions })
  } catch {
    return NextResponse.json({ error: "Could not read this PDF." }, { status: 422 })
  }
}
