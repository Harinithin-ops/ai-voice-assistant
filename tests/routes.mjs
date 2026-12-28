import assert from "node:assert/strict"
import { createServer } from "node:http"
import next from "next"

process.env.BACKEND_URL = "http://127.0.0.1:1"
const app = next({ dev: false, hostname: "127.0.0.1" })
await app.prepare()
const server = createServer(app.getRequestHandler())
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
const base = "http://127.0.0.1:" + server.address().port
async function post(path, body, status) {
  const response = await fetch(base + "/api/" + path, { method: "POST", body })
  const data = await response.json()
  console.log(path, response.status)
  assert.equal(response.status, status, JSON.stringify(data))
  return data
}
try {
  assert.equal((await fetch(base)).status, 200)
  await post("web-search", JSON.stringify({ query: " " }), 400)
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    const result = await post("web-search", JSON.stringify({ query: "latest weather today" }), 200)
    assert.equal(result.success, false)
    assert.deepEqual(result.searchResults, [])
  }
  await post("speech-to-text", new FormData(), 400)
  if (!process.env.GEMINI_API_KEY) {
    const audio = new FormData()
    audio.append("audio", new Blob(["test"], { type: "audio/webm" }), "test.webm")
    await post("speech-to-text", audio, 503)
  }
  await post("extract-pdf-questions", new FormData(), 400)
  const pdf = new FormData()
  const file = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "5 0 obj << /Length 87 >> stream",
    "BT /F1 12 Tf 20 200 Td (What is) Tj 0 -20 Td (blue?) Tj 0 -20 Td (Why?) Tj ET",
    "endstream", "endobj", "trailer << /Root 1 0 R /Size 6 >>", "%%EOF"
  ].join("\n")
  pdf.append("pdf", new Blob([file], { type: "application/pdf" }), "test.pdf")
  const result = await post("extract-pdf-questions", pdf, 200)
  assert.deepEqual(result.questions, ["What is blue?", "Why?"])
  await post("process-command", "{}", 400)
  for (const command of ["What's the time?", "What is the date?", "search for what is the time"]) {
    const clock = await post("process-command", JSON.stringify({ command }), 200)
    assert.equal(clock.source, "local")
    assert.match(clock.response, /\d/)
  }
  const hello = await post("process-command", JSON.stringify({ command: "hello" }), 200)
  assert.match(hello.response, /Hello/)
  const timer = await post("process-command", JSON.stringify({ command: "set timer for 5 minutes" }), 200)
  assert.equal(timer.success, false)
  const opened = await post("process-command", JSON.stringify({ command: "open google" }), 200)
  assert.equal(opened.action.url, "https://www.google.com")
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    const search = await post("process-command", JSON.stringify({ command: "search for clouds" }), 200)
    assert.equal(search.source, "web_search")
  }
} finally {
  server.close()
  await app.close()
}
