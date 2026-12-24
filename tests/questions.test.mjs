import { test } from "node:test"
import assert from "node:assert/strict"
import { cleanQuestion, isQuestion, summarize } from "../lib/question-summary.ts"

const page = (title, snippet) => ({ title, snippet, link: "https://example.org/" + title })

test("question routing preserves desktop commands and question intent", () => {
  for (const q of ["Why is the sky blue", "How does a pump work?", "Summarise the moon", "who invented the radio", "What is volume?"]) {
    assert.equal(isQuestion(q), true)
  }
  for (const q of ["open google", "open calculator", "volume up", "turn down the volume", "set volume to 50 percent"]) {
    assert.equal(isQuestion(q), false)
  }
  assert.equal(cleanQuestion("Could you tell me about lunar eclipses?"), "lunar eclipses?")
})

test("capital questions reject a misleading keyword match", () => {
  const unrelated = page("Capital punishment in France", "Capital punishment in France was abolished in 1981.")
  const useful = page("France", "The capital of France is Paris.")
  const answer = summarize("What is the capital of France?", [unrelated, useful])
  assert.equal(answer.response, useful.snippet)
  assert.deepEqual(answer.searchResults, [useful])
  assert.equal(summarize("What is the capital of France?", [unrelated]).response, "")
})

test("why questions prefer an explanation and discard duplicate sentences", () => {
  const sky = page("Sky", "The sky looks blue because air scatters blue light.")
  const color = page("Sky blue", "Sky blue is the name of a color.")
  assert.equal(summarize("Why is the sky blue?", [color, sky]).response, sky.snippet)
  const result = summarize("blue light", [sky, sky])
  assert.equal(result.response, sky.snippet)
  assert.equal(summarize("lunar eclipses", [sky]).response, "")
})
