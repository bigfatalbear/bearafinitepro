import { FFT } from "./fft";

const FRAME_SIZE = 2048;
const ANALYSIS_HOP = 512;

export function transformPitch(samples: Float32Array, semitones: number, rate = 1): Float32Array {
  if (semitones === 0 && rate === 1) return samples.slice();
  if (samples.length < FRAME_SIZE) return samples.slice();

  const fft = new FFT(FRAME_SIZE);
  const real = new Float32Array(FRAME_SIZE);
  const imag = new Float32Array(FRAME_SIZE);
  const window = new Float32Array(FRAME_SIZE);
  for (let i = 0; i < FRAME_SIZE; i += 1) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME_SIZE - 1));

  const synthesisHop = Math.max(1, Math.round(ANALYSIS_HOP * rate));
  const frames = Math.max(1, Math.floor((samples.length - FRAME_SIZE) / ANALYSIS_HOP) + 1);
  const outputLength = frames * synthesisHop + FRAME_SIZE;
  const output = new Float32Array(outputLength);
  const normalize = new Float32Array(outputLength);
  const previousPhase = new Float64Array(FRAME_SIZE / 2 + 1);
  const accumulatedPhase = new Float64Array(FRAME_SIZE / 2 + 1);
  const ratio = Math.pow(2, semitones / 12);

  for (let frame = 0; frame < frames; frame += 1) {
    const start = frame * ANALYSIS_HOP;
    real.fill(0);
    imag.fill(0);
    for (let i = 0; i < FRAME_SIZE; i += 1) real[i] = (samples[start + i] ?? 0) * window[i];
    fft.forward(real, imag);

    for (let bin = 0; bin <= FRAME_SIZE / 2; bin += 1) {
      const magnitude = Math.hypot(real[bin], imag[bin]);
      const phase = Math.atan2(imag[bin], real[bin]);
      if (bin > 0) {
        let delta = phase - previousPhase[bin];
        previousPhase[bin] = phase;
        delta -= (2 * Math.PI * bin * ANALYSIS_HOP) / FRAME_SIZE;
        delta = ((delta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        const trueBin = bin + (delta * FRAME_SIZE) / (2 * Math.PI);
        accumulatedPhase[bin] += (ratio * trueBin * 2 * Math.PI * synthesisHop) / FRAME_SIZE;
      }
      real[bin] = magnitude * Math.cos(accumulatedPhase[bin]);
      imag[bin] = magnitude * Math.sin(accumulatedPhase[bin]);
    }

    fft.inverse(real, imag);
    const offset = frame * synthesisHop;
    for (let i = 0; i < FRAME_SIZE; i += 1) {
      const value = real[i] * window[i];
      output[offset + i] += value;
      normalize[offset + i] += window[i] * window[i];
    }
  }

  for (let i = 0; i < outputLength; i += 1) {
    if (normalize[i] > 1e-6) output[i] /= normalize[i];
    else output[i] = 0;
  }
  return output;
}
