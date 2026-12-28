require("tsx/cjs")
const test = require("node:test")
const assert = require("node:assert/strict")
const { POST } = require("../app/api/process-command/route.ts")

test("Next forwards all power commands and confirmations only to the authenticated backend", async t => {
  process.env.BACKEND_TOKEN = "test-only"
  process.env.BACKEND_URL = "http://127.0.0.1:8002"
  const calls = []
  t.mock.method(global, "fetch", async (url, options) => {
    calls.push([String(url), options.headers.get("authorization"), options.body])
    if (!options.body) return Response.json({ status: "healthy" })
    return Response.json(JSON.parse(options.body).confirmation
      ? { success: true, response: "mocked" }
      : { action_taken: "confirm_power", data: { ticket: "once" }, response: "confirm" })
  })
  for (const action of ["shutdown", "restart", "lock", "sleep"]) {
    const command = action + " computer?"
    for (const confirmation of [undefined, "once"]) {
      const response = await POST(new Request("http://localhost:3000/api/process-command", {
        method: "POST", body: JSON.stringify({ command, confirmation })
      }))
      const data = await response.json()
      assert.equal(data.source, "backend")
      assert.ok(!JSON.stringify(data).includes("test-only"))
      if (!confirmation) assert.equal(data.action.ticket, "once")
      const [url, auth, body] = calls.at(-1)
      assert.equal(url, "http://127.0.0.1:8002/api/process-command")
      assert.equal(auth, "Bearer test-only")
      assert.equal(JSON.parse(body).command, command)
      assert.equal(JSON.parse(body).confirmation, confirmation)
    }
  }
})
