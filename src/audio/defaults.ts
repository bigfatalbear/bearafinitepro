import type { AppSettings, EffectSettings, Preset, AudioSettings } from "../types";

export const DEFAULT_AUDIO: AudioSettings = {
  inputGain: 1,
  noiseGateDb: -50,
  referenceA: 440,
  latencyHint: "interactive",
  monitorEnabled: false,
  sampleRate: null,
  outputDeviceId: null,
  inputDeviceId: null,
};

export const DEFAULT_EFFECTS: EffectSettings = {
  highPassHz: 85,
  highPassEnabled: true,
  eq: { low: 0, mid: 0, presence: 0, air: 0, bypass: [false, false, false, false] },
  compressor: { threshold: -18, ratio: 3, attack: 0.01, release: 0.15, makeup: 1.2, enabled: true },
  deEsser: { amount: 0.4, threshold: -24, enabled: false },
  reverb: { mix: 0.12, decay: 1.4, preDelay: 0.02, preset: "studio", enabled: true },
  delay: { time: 0.25, feedback: 0.25, mix: 0.08, sync: false, division: "1/4", enabled: false },
  pitchCorrection: { mode: "off", retune: 0.5, scale: "chromatic", key: "C", enabled: false },
  masterGain: 0.8,
  limiterEnabled: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  reducedMotion: false,
  largeControls: false,
  expertMode: false,
  fps: 60,
  particles: true,
  audio: DEFAULT_AUDIO,
  effects: DEFAULT_EFFECTS,
  onboardingDone: false,
};

const preset = (id: string, name: string, effects: Partial<EffectSettings>): Preset => ({
  id,
  name,
  builtIn: true,
  effects: { ...DEFAULT_EFFECTS, ...effects },
  createdAt: 0,
});

export const FACTORY_PRESETS: Preset[] = [
  preset("treino-puro", "TREINO PURO", { reverb: { ...DEFAULT_EFFECTS.reverb, enabled: false }, compressor: { ...DEFAULT_EFFECTS.compressor, enabled: false }, delay: { ...DEFAULT_EFFECTS.delay, enabled: false } }),
  preset("studio-pop", "STUDIO POP", { compressor: { threshold: -20, ratio: 4, attack: 0.008, release: 0.12, makeup: 1.4, enabled: true }, eq: { low: -2, mid: 1, presence: 3, air: 2, bypass: [false, false, false, false] } }),
  preset("acustico", "ACÚSTICO", { eq: { low: -3, mid: 0, presence: 1, air: 1, bypass: [false, false, false, false] }, reverb: { mix: 0.2, decay: 2, preDelay: 0.03, preset: "room", enabled: true } }),
  preset("modern-vocal", "MODERN VOCAL", { compressor: { threshold: -16, ratio: 5, attack: 0.005, release: 0.1, makeup: 1.6, enabled: true }, deEsser: { amount: 0.5, threshold: -22, enabled: true }, eq: { low: -4, mid: 2, presence: 4, air: 3, bypass: [false, false, false, false] } }),
  preset("trap", "TRAP", { reverb: { mix: 0.28, decay: 2.6, preDelay: 0.04, preset: "plate", enabled: true }, delay: { time: 0.375, feedback: 0.4, mix: 0.18, sync: true, division: "1/8", enabled: true }, compressor: { threshold: -14, ratio: 6, attack: 0.004, release: 0.08, makeup: 1.8, enabled: true } }),
  preset("live", "LIVE", { reverb: { mix: 0.08, decay: 0.9, preDelay: 0.01, preset: "room", enabled: true }, compressor: { threshold: -12, ratio: 3, attack: 0.012, release: 0.2, makeup: 1.3, enabled: true } }),
];
