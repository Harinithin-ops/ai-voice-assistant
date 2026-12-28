require("tsx/cjs")
require("fake-indexeddb/auto")
const { JSDOM } = require("jsdom")
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { window } = new JSDOM("<div id='root'></div>", { url: "http://localhost", pretendToBeVisual: true })
for (const name of ["window", "document", "Element", "SVGElement", "DocumentFragment", "MutationObserver", "HTMLInputElement", "HTMLElement", "Node", "Event", "CustomEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  global[name] = window[name]
}
global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
const React = require("react")
const { createRoot } = require("react-dom/client")
const { userHistoryService: db } = require("../lib/user-history.ts")
const auth = require.resolve("../components/auth/auth-context.tsx")
const user = { uid: "settings-test", displayName: "Test" }
require.cache[auth] = { loaded: true, exports: { useAuth: () => ({ user }) } }
const { SettingsModal } = require("../components/settings-modal.tsx")

async function until(condition) {
  for (let i = 0; i < 100; i++) {
    if (condition()) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  assert.fail("Timed out waiting for control")
}

test("Save Changes persists bio, Cancel discards edits and failed writes keep the modal open", async t => {
  const root = createRoot(document.getElementById("root"))
  t.after(() => root.unmount())
  const button = text => Array.from(document.querySelectorAll("button")).find(b => b.textContent.trim() === text)
  const bio = () => document.querySelector("#bio")
  const change = value => {
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(bio(), value)
    bio().dispatchEvent(new Event("input", { bubbles: true }))
  }
  const open = async () => {
    root.render(React.createElement(SettingsModal, { isOpen: true, onClose: () => root.render(null) }))
    await until(() => bio() && !bio().disabled)
  }
  await open()
  change("saved bio")
  button("Save Changes").click()
  await until(() => !bio())
  assert.equal((await db.getSettings(user.uid)).bio, "saved bio")
  await open()
  assert.equal(bio().value, "saved bio")
  change("discard")
  button("Cancel").click()
  await until(() => !bio())
  await open()
  assert.equal(bio().value, "saved bio")
  t.mock.method(db, "saveSettings", async () => { throw Error("quota") })
  button("Save Changes").click()
  await until(() => document.body.textContent.includes("Could not save"))
  assert.ok(bio())
  assert.equal(button("Save Changes").disabled, false)
})

test("assistant sends typed commands, clears replies, opens panels, exports and clears text", async t => {
  t.mock.method(window.HTMLCanvasElement.prototype, "getContext", () => null)
  const VoiceAssistant = require("../components/voice-assistant.tsx").default
  const root = createRoot(document.getElementById("root"))
  t.after(() => root.unmount())
  const button = text => Array.from(document.querySelectorAll("button")).find(b => b.textContent.trim() === text)
  const label = name => document.querySelector('[aria-label="' + name + '"]')
  const change = (field, value) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
  }
  const requests = []
  t.mock.method(global, "fetch", async (url, options) => {
    requests.push([url, JSON.parse(options.body)])
    return Response.json({ response: "Command received" })
  })
  let home = false
  root.render(React.createElement(VoiceAssistant, { onBackToLanding: () => { home = true } }))
  await until(() => label("Command"))
  assert.equal(button("Send").disabled, true)
  change(label("Command"), "hello")
  await until(() => !button("Send").disabled)
  button("Send").click()
  await until(() => document.body.textContent.includes("Command received"))
  assert.deepEqual(requests, [["/api/process-command", { command: "hello" }]])
  document.querySelector('[title="Clear conversation"]').click()
  await until(() => !document.body.textContent.includes("Command received"))
  button("Voice Settings").click()
  await until(() => button("Close") && !button("Close").closest(".hidden"))
  assert.match(document.body.textContent, /Speech playback is unavailable/)
  button("Close").click()
  await until(() => button("Close").closest(".hidden"))
  button("Accessibility").click()
  await until(() => label("Document content"))
  const downloads = []
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function () { downloads.push(this.download) })
  change(label("Document content"), "One <two> & three")
  await until(() => !label("Download as text file").disabled)
  label("Download as text file").click()
  label("Save as Word document").click()
  assert.deepEqual(downloads.map(name => name.split(".").pop()), ["txt", "doc"])
  label("Clear document content").click()
  await until(() => !label("Document content").value)
  button("Accessibility").click()
  await until(() => !label("Document content"))
  button("AI Features").click()
  await until(() => button("Upload Document"))
  const input = document.querySelector('input[accept*=".txt"]')
  Object.defineProperty(input, "files", { value: [new File(["a b c"], "sample.txt", {type:"text/plain"})] })
  input.dispatchEvent(new Event("change", { bubbles: true }))
  await until(() => document.body.textContent.includes("3 words"))
  label("Remove sample.txt").click()
  await until(() => !document.body.textContent.includes("sample.txt"))
  button("AI Features").click()
  label("Back to home").click()
  assert.ok(home)
})

test("microphone previews interim speech, confirms uncertain words and cancels pending restarts", async t => {
  const { SpeechRecognitionManager } = require("../components/speech-recognition-manager.tsx")
  const root = createRoot(document.getElementById("root"))
  const instances = []
  let starts = 0
  window.SpeechRecognition = class {
    constructor() { instances.push(this) }
    start() { starts++ }
    abort() { this.aborted = true }
    say(transcript, confidence, isFinal) {
      const result = Object.assign([{transcript, confidence}], {isFinal})
      this.onresult({resultIndex: 0, results: [result]})
    }
  }
  t.after(() => { root.unmount(); delete window.SpeechRecognition })
  const commands = [], confirmations = [], errors = []
  let preview
  const render = isListening => root.render(React.createElement(SpeechRecognitionManager, {
    isListening, useWhisper: false,
    onTranscript: text => commands.push(text),
    onInterim: text => { preview = text },
    onConfirmationNeeded: text => confirmations.push(text),
    onError: message => errors.push(message)
  }))
  render(true)
  await until(() => starts === 1)
  instances[0].say("open", 0.9, false)
  assert.equal(preview, "open")
  assert.deepEqual(commands, [])
  instances[0].say("open calculator", 0.97, true)
  assert.deepEqual(commands, ["open calculator"])
  instances[0].onend()
  render(false)
  await until(() => instances[0].aborted)
  await new Promise(resolve => setTimeout(resolve, 900))
  assert.equal(starts, 1)
  render(true)
  await until(() => starts === 2)
  instances[1].say("volume up", 0.1, true)
  assert.deepEqual(confirmations, ["volume up"])
  assert.equal(commands.length, 1)
  render(false)
  await until(() => instances[1].aborted)
  render(true)
  await until(() => starts === 3)
  instances[2].onerror({error: "not-allowed"})
  assert.match(errors[0], /access denied/)
})

test("landing sample uses the selected transcript, stops on change and has a text fallback", async t => {
  const { LandingPage } = require("../components/landing-page.tsx")
  const root = createRoot(document.getElementById("root"))
  t.after(() => {
    root.unmount()
    delete window.speechSynthesis
    delete window.SpeechSynthesisUtterance
  })
  let spoken, stopped = 0, starts = 0
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  window.speechSynthesis = { speak(item) { spoken = item.text }, cancel() { stopped++ } }
  const label = text => document.querySelector('[aria-label="' + text + '"]')
  root.render(React.createElement(LandingPage, {onGetStarted: () => starts++}))
  await until(() => label("Play sample answer"))
  label("Play sample answer").click()
  await until(() => label("Stop sample"))
  assert.match(spoken, /scatter blue light/)
  label("What is an echo?").click()
  await until(() => label("Play sample answer"))
  assert.equal(stopped, 1)
  assert.match(document.querySelector(".sample details").textContent, /reflects off/)
  document.querySelector(".ts-button").click()
  assert.equal(starts, 1)
})

test("account creation and sign-in switch fields without submitting", async t => {
  const { LoginForm } = require("../components/auth/login-form.tsx")
  const root = createRoot(document.getElementById("root"))
  t.after(() => root.unmount())
  root.render(React.createElement(LoginForm))
  await until(() => document.querySelector(".switch-account button"))
  document.querySelector(".switch-account button").click()
  await until(() => document.querySelector("#repeat"))
  document.querySelector('[aria-label="Show password"]').click()
  await until(() => document.querySelector("#password").type === "text")
  document.querySelector(".switch-account button").click()
  await until(() => !document.querySelector("#repeat"))
  assert.equal(document.querySelector("#password").type, "password")
})
