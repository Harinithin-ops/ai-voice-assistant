import "fake-indexeddb/auto"
import { test } from "node:test"
import assert from "node:assert/strict"
import { defaults, userHistoryService as db } from "../lib/user-history.ts"

test("preferences survive reopening and stay scoped to the account", async () => {
  const prefs = { ...defaults, bio: "Example", language: "fr-FR", history: false }
  await db.saveSettings("a", prefs)
  assert.deepEqual(await db.getSettings("a"), prefs)
  assert.deepEqual(await db.getSettings("b"), defaults)
  await db.addHistoryItem({ userId: "a", type: "command", content: "private", timestamp: new Date() })
  assert.deepEqual(await db.getUserHistory("a"), [])
})

test("history supports sorting, filtering, stats, isolated deletion and clearing", async () => {
  const first = { userId: "c", type: "command", content: "hello", timestamp: new Date(10) }
  const id = await db.addHistoryItem(first)
  await db.addHistoryItem({ ...first, type: "query", timestamp: new Date(20) })
  await db.deleteHistoryItem("d", id)
  assert.equal((await db.getUserHistory("c", 1))[0].type, "query")
  assert.equal((await db.getUserHistory("c", 1, "command"))[0].id, id)
  assert.deepEqual((await db.getHistoryStats("c")).lastActivity, new Date(20))
  await db.deleteHistoryItem("c", id)
  assert.equal((await db.getHistoryStats("c")).totalItems, 1)
  await db.clearUserHistory("c")
  assert.deepEqual(await db.getUserHistory("c"), [])
})

test("sessions can be started and ended", async () => {
  const id = await db.startSession("e")
  await db.endSession("e", id)
  assert.ok(id)
})
