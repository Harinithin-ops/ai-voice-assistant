import assert from "node:assert/strict"
import { createServer } from "node:http"
import next from "next"

process.env.VERCEL = "1"
process.env.GROQ_API_KEY = "mock-groq-sentinel"
const app = next({ dev: false, hostname: "127.0.0.1" })
await app.prepare()
const server = createServer(app.getRequestHandler())
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
const host = "127.0.0.1:" + server.address().port
const base = "http://" + host
const post = (path, command) => fetch(base + "/api/" + path, {
  method: "POST", headers: { origin: "https://" + host, "content-type": "application/json" },
  body: JSON.stringify({ command, query: command })
})
try {
  const page = await fetch(base)
  assert.equal(page.status, 200)
  const html = await page.text()
  assert.ok(!html.includes(process.env.GROQ_API_KEY))
  assert.match(html, /Groq/)
  for (const path of ["web-search", "process-command", "speech-to-text"]) {
    assert.equal((await post(path, "What is gravity?")).status, 401)
  }
  const result = await (await post("process-command", "open calculator")).json()
  assert.equal(result.success, false)
  assert.match(result.response, /local version only/)
  console.log("Hosted Next.js checks passed")
} finally {
  server.close()
  await app.close()
}
