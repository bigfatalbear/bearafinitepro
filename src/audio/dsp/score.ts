import type { ScoreResult } from "../../types";
import { midiToNoteName } from "./pitch";

export interface ScoreSample {
  cents: number;
  confidence: number;
  duration: number;
  midi: number;
}

export function calculateScore(samples: ScoreSample[], totalSeconds: number, corrections = 0): ScoreResult {
  if (!samples.length || totalSeconds <= 0) {
    return {
      score: 0, tuning: 0, stability: 0, coverage: 0, trendCents: 0,
      bestNote: null, criticalNote: null, maxDeviation: 0, minDeviation: 0,
      validSeconds: 0, inTuneSeconds: 0, outOfTuneSeconds: 0, corrections, samples: 0,
    };
  }

  let weightedCents = 0;
  let weightSum = 0;
  let validSeconds = 0;
  let inTuneSeconds = 0;
  let maxDeviation = 0;
  let minDeviation = Infinity;
  let bestMidi = -Infinity;
  let criticalMidi = Infinity;
  let bestError = Infinity;
  let criticalError = -Infinity;

  for (const sample of samples) {
    const confidence = Math.max(0, Math.min(1, sample.confidence));
    const duration = Math.max(0, sample.duration);
    const weight = confidence * duration;
    if (weight <= 0) continue;
    const deviation = Math.abs(sample.cents);
    weightedCents += sample.cents * weight;
    weightSum += weight;
    validSeconds += duration;
    if (deviation <= 50) inTuneSeconds += duration;
    if (deviation > maxDeviation) maxDeviation = deviation;
    if (deviation < minDeviation) minDeviation = deviation;
    if (deviation < bestError) { bestError = deviation; bestMidi = sample.midi; }
    if (deviation > criticalError) { criticalError = deviation; criticalMidi = sample.midi; }
  }

  if (weightSum <= 0) {
    return {
      score: 0, tuning: 0, stability: 0, coverage: 0, trendCents: 0,
      bestNote: null, criticalNote: null, maxDeviation: 0, minDeviation: 0,
      validSeconds: 0, inTuneSeconds: 0, outOfTuneSeconds: totalSeconds, corrections, samples: samples.length,
    };
  }

  const trendCents = weightedCents / weightSum;
  let varianceSum = 0;
  for (const sample of samples) varianceSum += Math.pow(sample.cents - trendCents, 2) * sample.confidence;
  const stability = Math.max(0, Math.min(1, 1 - Math.sqrt(varianceSum / weightSum) / 100));
  const tuning = Math.max(0, Math.min(1, 1 - Math.abs(trendCents) / 100));
  const coverage = Math.max(0, Math.min(1, validSeconds / totalSeconds));
  const score = Math.round((tuning * 0.6 + stability * 0.2 + coverage * 0.2) * 100);

  const best = midiToNoteName(bestMidi);
  const critical = midiToNoteName(criticalMidi);
  return {
    score,
    tuning: Math.round(tuning * 100),
    stability: Math.round(stability * 100),
    coverage: Math.round(coverage * 100),
    trendCents: Math.round(trendCents),
    bestNote: `${best.note}${best.octave}`,
    criticalNote: `${critical.note}${critical.octave}`,
    maxDeviation: Math.round(maxDeviation),
    minDeviation: Math.round(minDeviation),
    validSeconds: Number(validSeconds.toFixed(2)),
    inTuneSeconds: Number(inTuneSeconds.toFixed(2)),
    outOfTuneSeconds: Number(Math.max(0, totalSeconds - inTuneSeconds).toFixed(2)),
    corrections,
    samples: samples.length,
  };
}
