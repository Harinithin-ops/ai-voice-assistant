import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"

test("assistant data and Python caches stay local", () => {
  const paths = ["ai_features.db", "scripts/__pycache__/sample.pyc"]
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim()
  assert.equal(git("ls-files", "*ai_features.db", "*__pycache__/*"), "")
  for (const path of paths) assert.equal(git("check-ignore", path), path)
})
