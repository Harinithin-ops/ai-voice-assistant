// Batch 100 ms of mono PCM for the local recognizer.
class CommandPCM extends AudioWorkletProcessor {
  constructor() {
    super()
    this.samples = new Int16Array(1600)
    this.index = 0
    this.peak = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel) return true
    for (const sample of channel) {
      this.peak = Math.max(this.peak, Math.abs(sample))
      this.samples[this.index++] = Math.max(-32768, Math.min(32767, sample * 32768))
      if (this.index === this.samples.length) {
        this.port.postMessage({ pcm: this.samples.buffer, peak: this.peak }, [this.samples.buffer])
        this.samples = new Int16Array(1600)
        this.index = 0
        this.peak = 0
      }
    }
    return true
  }
}
registerProcessor("command-pcm", CommandPCM)
