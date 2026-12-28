import { createServer } from "node:http"
import next from "next"
import { WebSocketServer, WebSocket } from "ws"

const hostname = "127.0.0.1"
const port = 3000
const dev = process.argv.includes("--dev")
const app = next({ dev, hostname, port })
await app.prepare()
const handle = app.getRequestHandler()
const upgrade = app.getUpgradeHandler()
const hosts = new Set(["localhost:3000", "127.0.0.1:3000"])
function trusted(req) {
  return hosts.has(req.headers.host) && (!req.headers.origin || req.headers.origin === "http://" + req.headers.host)
}
const server = createServer((req, res) => {
  if (!trusted(req)) { res.writeHead(403).end(); return }
  return handle(req, res)
})
const relay = new WebSocketServer({ noServer: true, maxPayload: 16000 })
server.on("upgrade", (req, socket, head) => {
  if (!trusted(req)) return socket.destroy()
  const url = new URL(req.url, "http://localhost")
  if (url.pathname !== "/api/local-speech") return upgrade(req, socket, head)
  if (!req.headers.origin || !process.env.BACKEND_TOKEN) return socket.destroy()
  relay.handleUpgrade(req, socket, head, browser => {
    const mode = url.searchParams.get("mode") === "question" ? "?mode=question" : ""
    const backend = new WebSocket("ws://127.0.0.1:8002/api/local-speech" + mode, {
      origin: req.headers.origin,
      headers: { Authorization: "Bearer " + process.env.BACKEND_TOKEN },
      handshakeTimeout: 5000
    })
    browser.on("message", (data, binary) => {
      if (binary && backend.readyState === WebSocket.OPEN) backend.send(data)
    })
    backend.on("message", data => {
      if (browser.readyState === WebSocket.OPEN) browser.send(data.toString())
    })
    browser.on("error", () => backend.terminate())
    backend.on("error", () => browser.close(1011))
    browser.on("close", () => backend.close())
    backend.on("close", () => browser.close())
  })
})
server.listen(port, hostname, () => console.log("VoiceAI ready at http://localhost:3000"))
