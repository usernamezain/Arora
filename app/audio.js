class PCM extends AudioWorkletProcessor {
  constructor() {
    super();
    // Send 20 ms blocks at the AudioContext's native rate for this provider.
    this.chunk = new Int16Array(sampleRate / 50);
    this.offset = 0;
    this.noiseFloor = 0.008;
    this.hangover = 0;
    this.prevIn = 0;
    this.prevOut = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      // Gentle high-pass filter (alpha 0.96) strips DC offset and fan/room hum.
      const x = channel[i];
      const y = 0.96 * (this.prevOut + x - this.prevIn);
      this.prevIn = x;
      this.prevOut = y;
      this.chunk[this.offset++] = Math.max(-1, Math.min(1, y)) * 32767;
      if (this.offset === this.chunk.length) {
        let sumSq = 0;
        for (let j = 0; j < this.chunk.length; j++) {
          const s = this.chunk[j] / 32768;
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / this.chunk.length);
        const gate = Math.max(0.014, this.noiseFloor * 2.4);
        if (rms >= gate) {
          this.hangover = 10; // ~200 ms holdover so pauses between words stay intact
        } else {
          // Track ambient noise floor slowly upward, quickly downward.
          const rate = rms > this.noiseFloor ? 0.03 : 0.15;
          this.noiseFloor = Math.min(0.03, this.noiseFloor + (rms - this.noiseFloor) * rate);
          if (this.hangover > 0) this.hangover--;
          else this.chunk.fill(0);
        }
        this.port.postMessage(this.chunk.buffer);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("pcm", PCM);
