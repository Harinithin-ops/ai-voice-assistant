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
