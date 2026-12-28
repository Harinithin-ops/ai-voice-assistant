"use client"

import { aiHeaders, useAIMode } from "@/components/ai-mode"

import { useEffect, useRef } from "react"

declare global {
  interface Window {
    SpeechRecognition: any
    webkitSpeechRecognition: any
  }
}

interface SpeechRecognitionManagerProps {
  onTranscript: (transcript: string, confidence: number, method: "web-api" | "whisper") => void
  onReady?: () => void
  onInterim?: (text: string) => void
  onError: (error: string) => void
  isListening: boolean
  useWhisper: boolean
  onConfirmationNeeded?: (transcript: string, confidence: number) => void
}

export function SpeechRecognitionManager(props: SpeechRecognitionManagerProps) {
  const { online } = useAIMode()
  const { isListening, useWhisper } = props
  const handlers = useRef(props)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  useEffect(() => { handlers.current = props })

  useEffect(() => {
    if (!isListening || useWhisper) return
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) {
      handlers.current.onError("Browser recognition unavailable. Try a supported browser or type a command.")
      return
    }

    let active = true
    let restart: ReturnType<typeof setTimeout> | undefined
    let recognition: any
    const fail = (message: string) => {
      if (!active) return
      active = false
      clearTimeout(restart)
      handlers.current.onError(message)
    }
    const start = () => {
      if (!active) return
      try {
        recognition.lang = document.documentElement.lang || "en-US"
        recognition.start()
      } catch {
        fail("Could not start recognition. Close other microphone sessions and try again.")
      }
    }
    try {
      recognition = new Recognition()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.onstart = () => { if (active) handlers.current.onReady?.() }
      recognition.onresult = (event: any) => {
        if (!active) return
        let interim = ""
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]
          const text = result[0]?.transcript?.trim()
          if (!text) continue
          if (!result.isFinal) {
            interim += text + " "
            continue
          }
          const confidence = result[0].confidence ?? 0
          if (confidence < 0.5) {
            active = false
            handlers.current.onConfirmationNeeded?.(text, confidence)
            return
          }
          handlers.current.onTranscript(text, confidence, "web-api")
        }
        handlers.current.onInterim?.(interim.trim())
      }
      recognition.onerror = ({ error }: { error: string }) => {
        if (error === "no-speech") return
        const messages: Record<string, string> = {
          "not-allowed": "Microphone access denied. Allow microphone access and try again.",
          "audio-capture": "Microphone unavailable. Check the input device and try again.",
          "service-not-allowed": "Speech recognition is unavailable in this browser.",
          network: "Speech service unavailable. Check your connection or type a command."
        }
        fail(messages[error] || "Speech recognition stopped: " + error)
      }
      recognition.onend = () => {
        clearTimeout(restart)
        if (active) restart = setTimeout(start, 800)
      }
      start()
    } catch {
      fail("Speech recognition is unavailable in this browser.")
    }
    return () => {
      active = false
      clearTimeout(restart)
      handlers.current.onInterim?.("")
      if (recognition) {
        recognition.onend = recognition.onerror = recognition.onresult = null
        try { recognition.abort() } catch { /* Already stopped */ }
      }
    }
  }, [isListening, useWhisper, online])

  useEffect(() => () => {
    const recorder = mediaRecorderRef.current
    mediaRecorderRef.current = null
    if (recorder) {
      recorder.onstop = null
      recorder.stream.getTracks().forEach(track => track.stop())
    }
  }, [])

  useEffect(() => {
    if (!useWhisper) return
    if (!isListening) {
      const recorder = mediaRecorderRef.current
      if (recorder?.state === "recording") recorder.stop()
      return
    }
    let cancelled = false
    mediaRecorderRef.current = null
    async function record() {
      if (!window.MediaRecorder?.isTypeSupported("audio/webm")) {
        handlers.current.onError("WebM recording unavailable in this browser")
        return
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const close = () => stream.getTracks().forEach(track => track.stop())
      if (cancelled) return close()
      try {
        const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
        mediaRecorderRef.current = recorder
        const chunks: Blob[] = []
        recorder.ondataavailable = event => chunks.push(event.data)
        recorder.onstop = async () => {
          close()
          const form = new FormData()
          form.append("audio", new Blob(chunks, { type: "audio/webm" }), "speech.webm")
          try {
            const response = await fetch("/api/speech-to-text", { method: "POST", headers: await aiHeaders(online), body: form })
            const data = await response.json()
            if (mediaRecorderRef.current !== recorder) return
            if (!response.ok) return handlers.current.onError(data.error || "Transcription failed")
            if (window.confirm("Run this command? " + data.transcript)) {
              handlers.current.onTranscript(data.transcript, 0, "whisper")
            }
          } catch {
            handlers.current.onError("Transcription failed")
          }
        }
        recorder.start()
        handlers.current.onReady?.()
      } catch {
        close()
        handlers.current.onError("WebM recording unavailable in this browser")
      }
    }
    record().catch(() => { if (!cancelled) handlers.current.onError("Microphone unavailable") })
    return () => { cancelled = true }
  }, [isListening, useWhisper, online])

  return null
}
