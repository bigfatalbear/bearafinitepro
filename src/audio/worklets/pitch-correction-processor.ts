import { detectPitchYIN, frequencyToMidi, midiToFrequency } from "../dsp/pitch";

type CorrectionMode = "off" | "natural" | "pop" | "hard";
type Scale = "chromatic" | "major" | "minor";

class PitchCorrectionProcessor extends AudioWorkletProcessor {
  private readonly buffer = new Float32Array(2048);
  private readonly analysis = new Float32Array(2048);
  private write = 0;
  private read = 0;
  private counter = 0;
  private mode: CorrectionMode = "off";
  private key = "C";
  private scale: Scale = "chromatic";
  private retune = 0.5;
  private ratio = 1;
  private lastFrequency = 0;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent) => {
      const data = event.data as Partial<{ mode: CorrectionMode; key: string; scale: Scale; retune: number }>;
      if (data.mode) this.mode = data.mode;
      if (data.key) this.key = data.key;
      if (data.scale) this.scale = data.scale;
      if (typeof data.retune === "number") this.retune = Math.max(0, Math.min(1, data.retune));
    };
  }

  private updatePitch(): void {
    for (let i = 0; i < this.analysis.length; i += 1) this.analysis[i] = this.buffer[(this.write + i) % this.buffer.length];
    const { frequency, confidence } = detectPitchYIN(this.analysis, sampleRate);
    if (frequency <= 0 || confidence < 0.5) { this.lastFrequency = 0; return; }
    this.lastFrequency = frequency;
    const midi = frequencyToMidi(frequency);
    const rounded = Math.round(midi);
    const target = this.scale === "chromatic" ? rounded : this.nearestAllowed(rounded);
    const targetFrequency = midiToFrequency(target);
    const speed = this.mode === "hard" ? 0.9 : this.mode === "pop" ? 0.6 : 0.25;
    const amount = (0.35 + this.retune * 0.65) * speed;
    const desired = 1 + ((targetFrequency / frequency) - 1) * amount;
    this.ratio += (desired - this.ratio) * 0.3;
    if (!Number.isFinite(this.ratio) || this.ratio < 0.5 || this.ratio > 2) this.ratio = 1;
  }

  private nearestAllowed(midi: number): number {
    const keyIndex = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(this.key);
    const intervals = this.scale === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
    const allowed = intervals.map((interval) => (keyIndex + interval) % 12);
    for (let distance = 0; distance <= 12; distance += 1) {
      for (const offset of [-distance, distance]) {
        const candidate = midi + offset;
        if (allowed.includes(((candidate % 12) + 12) % 12)) return candidate;
      }
    }
    return midi;
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (!input || !output) return true;
    const active = this.mode !== "off" && this.lastFrequency > 0;

    for (let i = 0; i < output.length; i += 1) {
      const sample = input[i] ?? 0;
      this.buffer[this.write] = sample;
      this.write = (this.write + 1) % this.buffer.length;
      if (!active) { output[i] = sample; continue; }

      this.read += this.ratio;
      while (this.read >= this.buffer.length) this.read -= this.buffer.length;
      const second = (this.read + this.buffer.length / 2) % this.buffer.length;
      const firstIndex = Math.floor(this.read);
      const secondIndex = Math.floor(second);
      const phase = (this.read % (this.buffer.length / 2)) / (this.buffer.length / 2);
      const weight = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
      const shifted = this.buffer[firstIndex] * weight + this.buffer[secondIndex] * (1 - weight);
      output[i] = shifted * 0.9 + sample * 0.1;
    }

    this.counter += output.length;
    if (this.counter >= 1024) { this.counter = 0; this.updatePitch(); }
    return true;
  }
}

registerProcessor("pitch-correction-processor", PitchCorrectionProcessor);
