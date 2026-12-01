import { detectPitchYIN } from "../dsp/pitch";
import { frequencyToMidi, midiToNoteName } from "../dsp/pitch";

class PitchProcessor extends AudioWorkletProcessor {
  private readonly buffer = new Float32Array(2048);
  private cursor = 0;
  private counter = 0;
  private peak = 0;
  private sumSquares = 0;
  private samples = 0;
  private clipping = 0;

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const channel = input?.[0];
    if (!channel || channel.length === 0) return true;

    for (let i = 0; i < channel.length; i += 1) {
      const value = channel[i];
      this.buffer[this.cursor] = value;
      this.cursor = (this.cursor + 1) % this.buffer.length;
      this.peak = Math.max(this.peak, Math.abs(value));
      this.sumSquares += value * value;
      this.samples += 1;
      if (Math.abs(value) >= 0.99) this.clipping += 1;
    }
    this.counter += channel.length;
    if (this.counter < 1024) return true;
    this.counter = 0;

    const ordered = new Float32Array(this.buffer.length);
    for (let i = 0; i < this.buffer.length; i += 1) ordered[i] = this.buffer[(this.cursor + i) % this.buffer.length];

    const rms = Math.sqrt(this.sumSquares / Math.max(1, this.samples));
    const { frequency, confidence } = detectPitchYIN(ordered, sampleRate);
    const midi = frequency > 0 ? frequencyToMidi(frequency) : 0;
    const { note, octave } = midi > 0 ? midiToNoteName(midi) : { note: "C", octave: 0 };
    const targetMidi = midi > 0 ? Math.round(midi) : 0;
    const cents = midi > 0 ? (midi - targetMidi) * 100 : 0;

    this.port.postMessage({
      type: "pitch",
      frequency,
      midi,
      note,
      octave,
      cents,
      confidence,
      rms,
      peak: this.peak,
      clipping: this.clipping,
      timestamp: currentTime,
    });

    this.peak = 0;
    this.sumSquares = 0;
    this.samples = 0;
    this.clipping = 0;
    return true;
  }
}

registerProcessor("pitch-processor", PitchProcessor);
