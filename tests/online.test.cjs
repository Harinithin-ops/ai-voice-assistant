require("tsx/cjs")
const test = require("node:test")
const assert = require("node:assert/strict")
const { initializeApp } = require("firebase-admin/app")
const { getAuth } = require("firebase-admin/auth")
const commands = require("../app/api/process-command/route.ts").POST
const search = require("../app/api/web-search/route.ts").POST
const speech = require("../app/api/speech-to-text/route.ts").POST

const projectId = "test-project"
const auth = getAuth(initializeApp({ projectId }, "voiceai"))
const question = "What is the capital of France?"
const extract = "The capital of France is Paris."

function request(handler, token = "user-a", command = question) {
  const headers = { origin: "https://example.org", host: "example.org" }
  if (token) headers.authorization = "Bearer " + token
  const form = new FormData()
  form.append("audio", new Blob(["voice"], { type: "audio/webm" }), "clip.webm")
  return handler(new Request("https://example.org", { method: "POST", headers,
    body: handler === speech ? form : JSON.stringify({ query: command, command }) }))
}

function setup(t, status = 200) {
  Object.assign(process.env, { VERCEL: "1", GROQ_API_KEY: "mock-key", NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
    UPSTASH_REDIS_REST_URL: "https://store.example.org", UPSTASH_REDIS_REST_TOKEN: "redis-key" })
  t.mock.method(auth, "verifyIdToken", async token => {
    if (!token.startsWith("user-")) throw Error()
    return { uid: token }
  })
  const counters = new Map()
  const calls = []
  t.mock.method(global, "fetch", async (url, init) => {
    calls.push({ url: String(url), ...init })
    if (String(url) === process.env.UPSTASH_REDIS_REST_URL) {
      const [, , , key] = JSON.parse(init.body)
      counters.set(key, (counters.get(key) || 0) + 1)
      return Response.json({ result: counters.get(key) })
    }
    if (new URL(url).hostname === "en.wikipedia.org") {
      return Response.json({ query: { pages: [{ title: "France", extract }] } })
    }
    if (String(url).startsWith("https://api.groq.com/")) {
      return Response.json({ choices: [{ message: { content: "Paris." } }], text: "Hello" }, { status })
    }
    throw Error("Unexpected network request")
  })
  return calls
}

test("each online AI entry point rejects missing or invalid credentials before retrieval", async t => {
  const calls = setup(t)
  for (const handler of [commands, search, speech]) {
    for (const token of ["", "invalid"]) assert.equal((await request(handler, token)).status, 401)
  }
  delete process.env.UPSTASH_REDIS_REST_TOKEN
  assert.equal((await request(search)).status, 503)
  assert.equal(calls.length, 0)
})

test("Groq uses the requested models and credentials only on its own endpoints", async t => {
  const calls = setup(t)
  assert.equal((await (await request(commands)).json()).response, "Paris.")
  assert.equal((await (await request(speech)).json()).transcript, "Hello")
  const chat = calls.find(c => c.url.endsWith("/chat/completions"))
  assert.equal(JSON.parse(chat.body).model, "openai/gpt-oss-20b")
  assert.ok(chat.body.includes(extract))
  const audio = calls.find(c => c.url.endsWith("/audio/transcriptions"))
  assert.equal(audio.body.get("model"), "whisper-large-v3-turbo")
  assert.equal(await audio.body.get("file").text(), "voice")
  for (const c of calls) {
    const bearer = new Headers(c.headers).get("authorization")
    assert.equal(bearer, c.url.includes("groq.com") ? "Bearer mock-key" : c.url.includes("store.example") ? "Bearer redis-key" : null)
  }
})

test("the Redis counter is shared across endpoints and isolated by verified UID", async t => {
  const calls = setup(t)
  for (let i = 0; i < 10; i++) assert.equal((await request(speech)).status, 200)
  assert.equal((await request(commands)).status, 429)
  assert.equal((await request(search, "user-b")).status, 200)
  const [op, script] = JSON.parse(calls[0].body)
  assert.equal(op, "EVAL")
  assert.match(script, /INCR.*EXPIRE.*60/)
})

test("provider quota preserves excerpts and returns 429 for all entry points", async t => {
  setup(t, 429)
  for (const handler of [commands, search, speech]) {
    const result = await request(handler)
    assert.equal(result.status, 429)
    const data = await result.json()
    assert.match(data.error, /Groq quota/)
    if (handler !== speech) assert.ok(data.response.includes(extract))
  }
})

test("failed generation falls back to extractive summary", async t => {
  setup(t, 500)
  assert.equal((await (await request(search)).json()).response, extract)
})

test("hosted mode never contacts local services, even without the Groq key", async t => {
  const calls = setup(t)
  delete process.env.GROQ_API_KEY
  for (const text of ["open calculator", "launch notepad", "volume up", "lock computer", "shutdown computer"]) {
    const result = await (await request(commands, "", text)).json()
    assert.equal(result.success, false)
    assert.equal(result.action, null)
    assert.match(result.response, /local version only/)
  }
  assert.equal((await request(speech)).status, 503)
  assert.equal((await (await request(search)).json()).response, extract)
  assert.ok(calls.every(c => new URL(c.url).hostname === "en.wikipedia.org"))
})
