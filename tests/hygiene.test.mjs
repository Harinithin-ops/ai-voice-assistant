import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"

test("assistant data and Python caches stay local", () => {
  const paths = ["ai_features.db", "scripts/__pycache__/sample.pyc"]
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim()
  assert.equal(git("ls-files", "*ai_features.db", "*__pycache__/*"), "")
  for (const path of paths) assert.equal(git("check-ignore", path), path)
})

test("local speech labels and setup stay aligned", async () => {
  const { readFileSync } = await import("node:fs")
  const instructions = readFileSync("README.md", "utf8")
  assert.match(readFileSync("components/voice-assistant.tsx", "utf8"), /Local faster-whisper/)
  for (const phrase of ["setup:token", "ollama pull", "WHISPER_MODEL", "OLLAMA_MODEL"]) {
    assert.ok(instructions.includes(phrase))
  }
})

test("deployment credentials stay out of the public template and Git", async () => {
  const { readFileSync } = await import("node:fs")
  const { parseEnv } = await import("node:util")
  const template = parseEnv(readFileSync(".env.example", "utf8"))
  for (const [name, value] of Object.entries(template)) {
    assert.ok(!value, "Remove the value for " + name + " from .env.example")
  }
  for (const file of [".env.local", ".env.hosted.local"]) {
    assert.equal(execFileSync("git", ["check-ignore", file], { encoding: "utf8" }).trim(), file)
  }
})
