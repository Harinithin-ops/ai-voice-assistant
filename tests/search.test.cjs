require("tsx/cjs")
const test = require("node:test")
const assert = require("node:assert/strict")
const { searchWeb } = require("../lib/web-search.ts")
const question = "What is the capital of France?"
const extract = "The capital of France is Paris."
const pages = () => Response.json({ query: { pages: [{ title: "France", extract }] } })

test("Wikipedia works without search credentials", async t => {
  t.mock.method(global, "fetch", async url => {
    if (new URL(url).hostname !== "en.wikipedia.org") throw Error()
    return pages()
  })
  const data = await (await searchWeb(question)).json()
  assert.equal(data.response, extract)
  assert.equal(data.searchResults[0].link, "https://en.wikipedia.org/wiki/France")
})

test("local chat receives sources and no tools, with extractive fallback", async t => {
  let payload
  let ok = true
  t.mock.method(global, "fetch", async (url, init) => {
    if (new URL(url).hostname === "en.wikipedia.org") return pages()
    if (url !== "http://127.0.0.1:11434/api/chat" || !ok) throw Error()
    payload = JSON.parse(init.body)
    return Response.json({ message: { content: "Paris." } })
  })
  assert.equal((await (await searchWeb(question)).json()).response, "Paris.")
  assert.equal(payload.model, "qwen3.5:4b")
  assert.equal(payload.think, false)
  assert.equal(payload.tools, undefined)
  assert.ok(payload.messages[1].content.includes(extract))
  process.env.OLLAMA_MODEL = "alternate"
  await searchWeb(question)
  assert.equal(payload.model, "alternate")
  delete process.env.OLLAMA_MODEL
  ok = false
  assert.equal((await (await searchWeb(question)).json()).response, extract)
})
