import type { NoteName, ScaleType } from "../../types";

export const NOTE_NAMES: NoteName[] = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

export function frequencyToMidi(frequency: number, referenceA = 440): number {
  if (!Number.isFinite(frequency) || frequency <= 0) return 0;
  return 69 + 12 * Math.log2(frequency / referenceA);
}

export function midiToFrequency(midi: number, referenceA = 440): number {
  return referenceA * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToCents(frequency: number, target: number, referenceA = 440): number {
  if (!Number.isFinite(frequency) || frequency <= 0 || !Number.isFinite(target) || target <= 0) return 0;
  const actual = frequencyToMidi(frequency, referenceA);
  const expected = frequencyToMidi(target, referenceA);
  return (actual - expected) * 100;
}

export function midiToNoteName(midi: number): { note: NoteName; octave: number } {
  const rounded = Math.round(midi);
  const index = ((rounded % 12) + 12) % 12;
  return { note: NOTE_NAMES[index], octave: Math.floor(rounded / 12) - 1 };
}

export function noteNameToMidi(note: string): number {
  const match = /^([A-Ga-g])(#|b)?(-?\d+)$/.exec(note.trim());
  if (!match) return 60;
  const base = NOTE_NAMES.findIndex((item) => item[0] === match[1].toUpperCase());
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  const octave = Number(match[3]);
  return (octave + 1) * 12 + base + accidental;
}

export function noteLabel(note: NoteName, octave: number): string {
  return `${note}${octave}`;
}

export function scalePitchClasses(key: NoteName, scale: ScaleType): number[] {
  const tonic = NOTE_NAMES.indexOf(key);
  return SCALE_INTERVALS[scale].map((interval) => (tonic + interval) % 12);
}

export function isInScale(midi: number, key: NoteName, scale: ScaleType): boolean {
  return scalePitchClasses(key, scale).includes(((Math.round(midi) % 12) + 12) % 12);
}

export function nearestScaleNote(midi: number, key: NoteName, scale: ScaleType): number {
  const rounded = Math.round(midi);
  const allowed = scalePitchClasses(key, scale);
  for (let distance = 0; distance <= 12; distance += 1) {
    for (const offset of [-distance, distance]) {
      const candidate = rounded + offset;
      if (allowed.includes(((candidate % 12) + 12) % 12)) return candidate;
    }
  }
  return rounded;
}

export interface PitchEstimate {
  frequency: number;
  confidence: number;
}

export function detectPitchYIN(input: Float32Array, sampleRate: number, threshold = 0.15): PitchEstimate {
  const size = input.length;
  const tauMax = Math.min(Math.floor(size / 2), Math.floor(sampleRate / 70));
  const tauMin = Math.max(2, Math.floor(sampleRate / 1200));
  if (tauMax <= tauMin) return { frequency: 0, confidence: 0 };

  const windowSize = size - tauMax;
  if (windowSize < 64) return { frequency: 0, confidence: 0 };

  const difference = new Float64Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau += 1) {
    let sum = 0;
    for (let j = 0; j < windowSize; j += 1) {
      const delta = input[j] - input[j + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }

  const cmnd = new Float64Array(tauMax + 1);
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau += 1) {
    running += difference[tau];
    cmnd[tau] = running === 0 ? 1 : (difference[tau] * tau) / running;
  }

  let chosen = -1;
  for (let tau = tauMin; tau <= tauMax; tau += 1) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= tauMax && cmnd[tau + 1] < cmnd[tau]) tau += 1;
      chosen = tau;
      break;
    }
  }

  if (chosen < 0) {
    let best = Infinity;
    for (let tau = tauMin; tau <= tauMax; tau += 1) {
      if (cmnd[tau] < best) {
        best = cmnd[tau];
        chosen = tau;
      }
    }
  }
  if (chosen < 0) return { frequency: 0, confidence: 0 };

  let tauRefined = chosen;
  if (chosen > tauMin && chosen < tauMax) {
    const a = cmnd[chosen - 1];
    const b = cmnd[chosen];
    const c = cmnd[chosen + 1];
    const denominator = 2 * (2 * b - a - c);
    if (denominator !== 0) tauRefined = chosen + (c - a) / denominator;
  }
  if (!Number.isFinite(tauRefined) || tauRefined <= 0) tauRefined = chosen;

  return {
    frequency: sampleRate / tauRefined,
    confidence: Math.max(0, Math.min(1, 1 - cmnd[chosen])),
  };
}
