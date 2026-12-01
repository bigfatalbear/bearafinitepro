import { FFT } from "./fft";
import { NOTE_NAMES } from "./pitch";
import type { NoteName } from "../../types";

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

export interface KeyEstimate {
  key: NoteName;
  scale: "major" | "minor";
  confidence: number;
}

function correlation(a: number[], b: number[]): number {
  let sumA = 0;
  let sumB = 0;
  let sumAB = 0;
  let sumA2 = 0;
  let sumB2 = 0;
  for (let i = 0; i < 12; i += 1) {
    sumA += a[i]; sumB += b[i]; sumAB += a[i] * b[i]; sumA2 += a[i] * a[i]; sumB2 += b[i] * b[i];
  }
  const denominator = Math.sqrt(sumA2 - (sumA * sumA) / 12) * Math.sqrt(sumB2 - (sumB * sumB) / 12);
  return denominator === 0 ? 0 : (sumAB - (sumA * sumB) / 12) / denominator;
}

function rotate(profile: number[], tonic: number): number[] {
  return profile.map((_, index) => profile[(index - tonic + 12) % 12]);
}

export function estimateKey(samples: Float32Array, sampleRate: number): KeyEstimate {
  const size = 4096;
  const hop = 2048;
  const fft = new FFT(size);
  const real = new Float32Array(size);
  const imag = new Float32Array(size);
  const chroma = new Float64Array(12);
  const frames = Math.max(1, Math.floor((samples.length - size) / hop) + 1);

  for (let frame = 0; frame < frames; frame += 1) {
    real.fill(0);
    imag.fill(0);
    const start = frame * hop;
    for (let i = 0; i < size; i += 1) {
      const value = samples[start + i] ?? 0;
      real[i] = value * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
    }
    fft.forward(real, imag);
    for (let bin = 1; bin < size / 2; bin += 1) {
      const frequency = (bin * sampleRate) / size;
      if (frequency < 55 || frequency > 5000) continue;
      const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
      const pitchClass = ((midi % 12) + 12) % 12;
      chroma[pitchClass] += Math.hypot(real[bin], imag[bin]);
    }
  }

  const total = Array.from(chroma).reduce((sum, value) => sum + value, 0);
  if (total <= 0) return { key: "C", scale: "major", confidence: 0 };
  const normalized = Array.from(chroma, (value) => value / total);

  let best = { key: "C" as NoteName, scale: "major" as "major" | "minor", score: -Infinity };
  for (let tonic = 0; tonic < 12; tonic += 1) {
    const major = correlation(normalized, rotate(MAJOR_PROFILE, tonic));
    const minor = correlation(normalized, rotate(MINOR_PROFILE, tonic));
    if (major > best.score) best = { key: NOTE_NAMES[tonic], scale: "major", score: major };
    if (minor > best.score) best = { key: NOTE_NAMES[tonic], scale: "minor", score: minor };
  }
  return { key: best.key, scale: best.scale, confidence: Math.max(0, Math.min(1, best.score)) };
}
