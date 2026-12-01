export interface BpmEstimate {
  bpm: number;
  confidence: number;
}

function energyEnvelope(samples: Float32Array, sampleRate: number, windowSeconds = 0.02): Float32Array {
  const window = Math.max(64, Math.floor(sampleRate * windowSeconds));
  const count = Math.floor(samples.length / window);
  const envelope = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    let sum = 0;
    const start = i * window;
    for (let j = 0; j < window; j += 1) {
      const value = samples[start + j];
      sum += value * value;
    }
    envelope[i] = Math.sqrt(sum / window);
  }
  return envelope;
}

export function estimateBpm(samples: Float32Array, sampleRate: number): BpmEstimate {
  const envelope = energyEnvelope(samples, sampleRate);
  if (envelope.length < 32) return { bpm: 0, confidence: 0 };

  const onset = new Float32Array(envelope.length);
  let mean = 0;
  for (let i = 1; i < envelope.length; i += 1) {
    onset[i] = Math.max(0, envelope[i] - envelope[i - 1]);
    mean += onset[i];
  }
  mean /= Math.max(1, onset.length - 1);
  for (let i = 0; i < onset.length; i += 1) onset[i] = Math.max(0, onset[i] - mean);

  const fps = sampleRate / Math.max(64, Math.floor(sampleRate * 0.02));
  const minLag = Math.max(2, Math.round((60 / 180) * fps));
  const maxLag = Math.min(onset.length - 2, Math.round((60 / 60) * fps));
  if (maxLag <= minLag) return { bpm: 0, confidence: 0 };

  let bestLag = 0;
  let bestScore = -Infinity;
  let totalEnergy = 0;
  for (let i = 0; i < onset.length; i += 1) totalEnergy += onset[i] * onset[i];
  if (totalEnergy <= 0) return { bpm: 0, confidence: 0 };

  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let score = 0;
    for (let i = lag; i < onset.length; i += 1) score += onset[i] * onset[i - lag];
    score /= totalEnergy;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  if (bestLag === 0) return { bpm: 0, confidence: 0 };

  let bpm = (60 * fps) / bestLag;
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;

  return { bpm: Math.round(bpm), confidence: Math.max(0, Math.min(1, bestScore * 4)) };
}
