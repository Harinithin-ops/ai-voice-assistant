import { AudioLines } from "lucide-react"

export function Brand() {
  return <span className="voice-brand"><AudioLines aria-hidden strokeWidth={2.8} />VoiceAI Pro</span>
}

export function VoiceArt() {
  return <div aria-hidden className="voice-art" />
}

export function Bars() {
  return <span aria-hidden className="voice-bars">{Array.from({length: 43}, (_, i) =>
    <i key={i} style={{height: (15 + Math.abs(Math.sin(i*.33) * Math.cos(i*.88)) * 85).toFixed(1) + "%", animationDelay: -(i % 9)*.13 + "s"}} />
  )}</span>
}
