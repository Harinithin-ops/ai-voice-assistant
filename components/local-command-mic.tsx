"use client"

import { useEffect, useRef, useState } from "react"

type Props = {
  questionMode: boolean
  onCommand: (command: string, confidence: number, confirm: boolean) => void
  onError: (message: string) => void
  onReady: () => void
}

export function LocalCommandMic(props: Props) {
  const callbacks = useRef(props)
  useEffect(() => { callbacks.current = props })
  const [level, setLevel] = useState(0)
  const [partial, setPartial] = useState("")
  useEffect(() => {
    let closed = false
    let stream: MediaStream | undefined
    let context: AudioContext | undefined
    let socket: WebSocket | undefined
    let node: AudioWorkletNode | undefined
    const startup = setTimeout(() => fail("Microphone startup timed out. Check browser permissions."), 20000)

    function close() {
      if (closed) return
      closed = true
      clearTimeout(startup)
      node?.disconnect()
      stream?.getTracks().forEach(track => track.stop())
      socket?.close()
      void context?.close()
    }
    function fail(message: string) {
      if (closed) return
      close()
      callbacks.current.onError(message)
    }

    async function start() {
      context = new AudioContext({ sampleRate: 16000 })
      await context.resume()
      if (closed) return
      await context.audioWorklet.addModule("/command-pcm.js")
      if (closed) return
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true, autoGainControl: true, echoCancellation: true }
      })
      if (closed) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      const source = context.createMediaStreamSource(stream)
      const processor = new AudioWorkletNode(context, "command-pcm")
      node = processor
      const ws = new WebSocket("ws://" + location.host + "/api/local-speech" + (callbacks.current.questionMode ? "?mode=question" : ""))
      socket = ws
      ws.onerror = ws.onclose = () => fail("Local speech service unavailable. Start the desktop backend or choose browser speech.")
      ws.onmessage = event => {
        if (closed) return
        const data = JSON.parse(event.data)
        if (data.error) return fail(data.error)
        if (data.ready) {
          processor.port.onmessage = ({ data }) => {
            if (closed || ws.readyState !== WebSocket.OPEN) return
            if (ws.bufferedAmount > 96000) return fail("Local recognition fell behind. Please try again.")
            ws.send(data.pcm)
            setLevel(Math.min(100, Math.round(data.peak * 200)))
          }
          processor.onprocessorerror = () => fail("Microphone processing stopped.")
          source.connect(processor)
          processor.connect(source.context.destination)
          clearTimeout(startup)
          callbacks.current.onReady()
        } else if (data.command) {
          close()
          callbacks.current.onCommand(data.command, data.confidence, data.confirm)
        } else if (typeof data.partial === "string") setPartial(data.partial)
      }
    }
    start().catch(error => fail(error?.name === "NotAllowedError"
      ? "Microphone access denied. Allow microphone access for localhost and try again."
      : "Could not open the microphone. Check the selected input device and browser audio support."))
    return close
  }, [])

  return <div className="space-y-1 text-sm text-green-200">
    <meter className="w-48" aria-label="Microphone level" min="0" max="100" value={level} />
    <p aria-live="polite">{partial}</p>
  </div>
}
