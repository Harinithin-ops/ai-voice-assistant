"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUpRight, ArrowUp, Play, Square, FileText, BookOpen, Mic, Monitor, Menu, X, Plus, Headphones } from "lucide-react"
import { useAuth } from "./auth/auth-context"
import { UserProfileDropdown } from "./user-profile-dropdown"
import { Brand, VoiceArt, Bars } from "./voice-brand"

const examples = [
  ["Why is the sky blue?", "Air molecules scatter blue light more than red light, so blue reaches your eyes from all directions."],
  ["What is an echo?", "An echo is sound that reflects off a surface and reaches you after the original sound."],
  ["How do bees communicate?", "Honeybees use a waggle dance to show other bees the direction and distance to food."],
]

function Sample() {
  const [index, select] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  const [question, answer] = examples[index]

  useEffect(() => () => {
    if (current.current) {
      current.current = null
      window.speechSynthesis.cancel()
    }
  }, [])

  function stop() {
    if (current.current) {
      current.current = null
      window.speechSynthesis.cancel()
    }
    setPlaying(false)
  }

  function play() {
    if (playing) return stop()
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return setFailed(true)
    const speech = new window.SpeechSynthesisUtterance(answer)
    current.current = speech
    speech.lang = "en-US"
    speech.onend = speech.onerror = (event: SpeechSynthesisEvent) => {
      if (current.current !== speech) return
      current.current = null
      setPlaying(false)
      setFailed(event.type === "error")
    }
    setFailed(false)
    setPlaying(true)
    window.speechSynthesis.speak(speech)
  }

  return <div className="showpiece" data-playing={playing}>
    <VoiceArt />
    <section aria-label="Sample answers" className="sample">
      <div className="sample-top">
        <button type="button" className="sample-play" onClick={play} aria-label={playing ? "Stop sample" : "Play sample answer"}>
          {playing ? <Square size={16} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
        </button>
        <div><small>{playing ? "Playing sample" : "Voice sample"}</small><strong>{question}</strong></div>
        <Bars />
      </div>
      <div className="sample-foot">
        <details><summary>Read answer</summary><p>{answer}</p></details>
        <div className="dots">{examples.map(([q], i) => <button key={q} aria-label={q} aria-pressed={i === index} onClick={() => {stop(); select(i); setFailed(false)}}><i /></button>)}</div>
      </div>
      {failed && <p role="alert">Audio unavailable. Select Read answer for the transcript.</p>}
    </section>
  </div>
}

const help = [
  ["How do I ask a question?", "Sign in, choose a speech mode and allow microphone access. Speak a question or type it and press Enter. With Whisper, stop the recording and review the text before submitting."],
  ["Can I use it offline?", "The Windows version runs Vosk, faster-whisper and Ollama locally after setup. Signing in and looking up Wikipedia sources still need internet access."],
  ["What happens to my audio?", "Online Whisper sends recordings to Groq when you stop recording. Browser speech may use your browser provider. Local faster-whisper and Vosk process recordings on your PC."],
  ["Where is my history saved?", "Saved commands and preferences stay in this browser. Open your profile and choose Privacy to review or clear history. Online questions go to Wikipedia and selected excerpts and questions go to Groq."],
]

interface LandingPageProps { onGetStarted: () => void; onShowLogin?: () => void }

export function LandingPage({onGetStarted, onShowLogin}: LandingPageProps) {
  const {user} = useAuth()
  const [open, setOpen] = useState(false)
  const links = <><a href="#features">Features</a><a href="#guide">How it works</a><a href="#privacy" onClick={() => document.getElementById("privacy")?.setAttribute("open", "")}>Privacy</a></>
  return <div id="top" className="public-page">
    <header className="site-nav frame" onKeyDown={e => {if (e.key === "Escape") setOpen(false)}}>
      <a href="#top"><Brand /></a>
      <nav aria-label="Main" data-open={open} onClick={() => setOpen(false)}>{links}</nav>
      <div className={user ? "nav-actions signed-in" : "nav-actions"}>
        {user ? <UserProfileDropdown/> : <button className="nav-login" onClick={onShowLogin}>Sign in</button>}
        <button className="ink-button" onClick={onGetStarted}>{user ? "Open assistant" : "Get started"} <ArrowUpRight size={17}/></button>
        <button className="nav-toggle" aria-label="Navigation menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      </div>
    </header>
    <main className="frame">
      <section className="intro">
        <div className="intro-copy">
          <h1>Your voice,<br/><span>in command.</span></h1>
          <p>Ask a question, hear the answer and check the sources. Speak naturally or type when it’s quiet.</p>
          <div className="intro-actions">
            <button className="ts-button ink-button" onClick={onGetStarted}><Mic size={20}/> {user ? "Open assistant" : "Try VoiceAI Pro"}</button>
            <a href="#guide">How it works <ArrowUpRight size={17}/></a>
          </div>
        </div>
        <Sample />
      </section>
      <section id="features" className="features">
        <h2>What you can do</h2>
        <div className="bento">
          <section className="tile research"><BookOpen/><h3>Follow the sources</h3><p>Get a short answer, then open the Wikipedia excerpts behind it.</p>
            <div className="sheets" aria-hidden><div/><div/><div><BookOpen size={22}/>Wikipedia<i/><i/><i/></div></div>
          </section>
          <section className="tile listen"><Headphones/><h3>Listen back</h3><p>Choose a voice and adjust the reading speed.</p><Bars/></section>
          <section className="tile documents"><FileText/><h3>Find the questions</h3><p>Pull questions from selectable text in a PDF, even across line breaks.</p></section>
          <section className="tile desktop"><Monitor/><h3>Control your PC</h3><p>In the local Windows version, open apps, change the volume and set reminders. Power commands need your confirmation.</p>
            <div className="keycaps" aria-hidden><kbd>Ctrl</kbd><kbd><Mic size={24}/></kbd></div>
          </section>
        </div>
      </section>
      <section id="guide" className="guide">
        <h2>How it works</h2>
        <div>{help.map(([title, text], i) => <details key={title} id={i===2 ? "privacy" : undefined} open={i===0}>
          <summary>{title}<Plus size={21}/></summary><p>{text}</p>
        </details>)}</div>
      </section>
      <section className="start-panel"><h2>What’s on your mind?</h2><button onClick={onGetStarted} className="ink-button">Open assistant <ArrowUpRight size={19}/></button></section>
    </main>
    <footer className="site-footer frame"><a href="#top"><Brand/></a><nav aria-label="Footer">{links}</nav><a href="#top">Back to top <ArrowUp size={16}/></a></footer>
  </div>
}
