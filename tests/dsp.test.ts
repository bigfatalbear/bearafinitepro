import { describe, expect, it } from "vitest";
import { detectPitchYIN, frequencyToCents, frequencyToMidi, midiToFrequency, midiToNoteName, nearestScaleNote, noteNameToMidi } from "../src/audio/dsp/pitch";
import { calculateScore } from "../src/audio/dsp/score";
import { estimateBpm } from "../src/audio/dsp/bpm";
import { estimateKey } from "../src/audio/dsp/key";
import { encodeWav } from "../src/audio/dsp/wav";
import { transformPitch } from "../src/audio/dsp/transform";

describe("conversões de pitch", () => {
  it("converte frequência, MIDI e cents", () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(midiToFrequency(69)).toBeCloseTo(440, 6);
    expect(midiToFrequency(60, 432)).toBeCloseTo(432 * Math.pow(2, -9 / 12), 6);
    expect(frequencyToCents(440, 440)).toBeCloseTo(0, 6);
    expect(midiToNoteName(61)).toEqual({ note: "C#", octave: 4 });
    expect(noteNameToMidi("A4")).toBe(69);
  });

  it("mapeia notas para a escala", () => {
    expect(nearestScaleNote(61, "C", "major")).toBe(60);
    expect(nearestScaleNote(61, "C", "chromatic")).toBe(61);
  });
});

describe("detecção de pitch", () => {
  it("detecta um seno sintético de 220 Hz", () => {
    const rate = 44100;
    const samples = new Float32Array(4096);
    for (let i = 0; i < samples.length; i += 1) samples[i] = 0.6 * Math.sin((2 * Math.PI * 220 * i) / rate);
    const result = detectPitchYIN(samples, rate);
    expect(result.frequency).toBeGreaterThan(210);
    expect(result.frequency).toBeLessThan(230);
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("retorna confiança zero para silêncio", () => {
    expect(detectPitchYIN(new Float32Array(4096), 44100).confidence).toBe(0);
  });
});

describe("score", () => {
  it("pondera afinação, estabilidade e cobertura", () => {
    const score = calculateScore([
      { cents: 2, confidence: 0.9, duration: 1, midi: 60 },
      { cents: -3, confidence: 0.8, duration: 1, midi: 60 },
    ], 2);
    expect(score.score).toBeGreaterThan(80);
    expect(score.tuning).toBeGreaterThan(90);
    expect(score.coverage).toBe(100);
    expect(score.validSeconds).toBe(2);
  });

  it("não inventa dados sem amostras", () => {
    const score = calculateScore([], 10);
    expect(score.score).toBe(0);
    expect(score.bestNote).toBeNull();
  });
});

describe("análise de playback", () => {
  it("estima BPM de uma sequência de pulsos", () => {
    const rate = 44100;
    const samples = new Float32Array(rate * 10);
    for (let beat = 0; beat < 20; beat += 1) {
      const start = Math.floor(beat * 0.5 * rate);
      for (let i = 0; i < 200; i += 1) samples[start + i] = Math.sin((2 * Math.PI * 100 * i) / rate) * Math.exp(-i / 60);
    }
    const bpm = estimateBpm(samples, rate);
    expect(bpm.bpm).toBeGreaterThanOrEqual(100);
    expect(bpm.bpm).toBeLessThanOrEqual(140);
  });

  it("retorna uma tonalidade válida para um acorde", () => {
    const rate = 44100;
    const samples = new Float32Array(rate * 2);
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / rate;
      samples[i] = 0.2 * (Math.sin(2 * Math.PI * 261.63 * t) + Math.sin(2 * Math.PI * 329.63 * t) + Math.sin(2 * Math.PI * 392 * t));
    }
    const key = estimateKey(samples, rate);
    expect(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]).toContain(key.key);
    expect(["major", "minor"]).toContain(key.scale);
  });
});

describe("exportação e transformação", () => {
  it("gera cabeçalho WAV PCM válido", async () => {
    const blob = encodeWav([new Float32Array(100)], 48000);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe("WAVE");
    expect(blob.size).toBe(44 + 200);
  });

  it("preserva o tamanho ao mudar apenas o pitch", () => {
    const samples = new Float32Array(4096);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i / 12) * 0.3;
    const shifted = transformPitch(samples, 2, 1);
    expect(shifted.length).toBeGreaterThan(samples.length - 2048);
    expect(shifted.some((value) => Math.abs(value) > 0.01)).toBe(true);
  });
});
