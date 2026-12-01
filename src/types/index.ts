export type NoteName =
  | "C" | "C#" | "D" | "D#" | "E" | "F" | "F#" | "G" | "G#" | "A" | "A#" | "B";

export type ScaleType = "chromatic" | "major" | "minor";

export interface PitchData {
  frequency: number;
  midi: number;
  note: NoteName;
  octave: number;
  cents: number;
  confidence: number;
  rms: number;
  peak: number;
  clarity: number;
  timestamp: number;
}

export interface AudioSettings {
  inputGain: number;
  noiseGateDb: number;
  referenceA: number;
  latencyHint: AudioContextLatencyCategory;
  monitorEnabled: boolean;
  sampleRate: number | null;
  outputDeviceId: string | null;
  inputDeviceId: string | null;
}

export interface EffectSettings {
  highPassHz: number;
  highPassEnabled: boolean;
  eq: { low: number; mid: number; presence: number; air: number; bypass: boolean[] };
  compressor: { threshold: number; ratio: number; attack: number; release: number; makeup: number; enabled: boolean };
  deEsser: { amount: number; threshold: number; enabled: boolean };
  reverb: { mix: number; decay: number; preDelay: number; preset: "room" | "studio" | "hall" | "plate"; enabled: boolean };
  delay: { time: number; feedback: number; mix: number; sync: boolean; division: string; enabled: boolean };
  pitchCorrection: { mode: "off" | "natural" | "pop" | "hard"; retune: number; scale: ScaleType; key: NoteName; enabled: boolean };
  masterGain: number;
  limiterEnabled: boolean;
}

export type RecordingMode = "voice" | "voice-playback" | "voice-guide" | "full-mix";

export interface TrackMeta {
  id: string;
  name: string;
  fileName: string;
  mimeType: string;
  size: number;
  duration: number;
  sampleRate: number;
  channels: number;
  bpm: number;
  bpmConfidence: number;
  key: NoteName;
  keyScale: "major" | "minor";
  keyConfidence: number;
  createdAt: number;
  favorite: boolean;
  peaks: number[];
  blobId?: string;
}

export interface VocalProfile {
  id: string;
  name: string;
  lowestNote: string;
  highestNote: string;
  comfortableLow: string;
  comfortableHigh: string;
  referenceA: number;
  sensitivity: number;
  confidence: number;
  estimatedCategory: string;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  trackId: string | null;
  key: NoteName;
  scale: ScaleType;
  bpm: number;
  transpose: number;
  tempoRate: number;
  loopStart: number;
  loopEnd: number;
  loopEnabled: boolean;
  effects: EffectSettings;
  profileId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Preset {
  id: string;
  name: string;
  builtIn: boolean;
  effects: EffectSettings;
  createdAt: number;
}

export interface Recording {
  id: string;
  name: string;
  projectId: string | null;
  mode: RecordingMode;
  duration: number;
  score: number | null;
  size: number;
  mimeType: string;
  createdAt: number;
  blobId?: string;
}

export interface ScoreResult {
  score: number;
  tuning: number;
  stability: number;
  coverage: number;
  trendCents: number;
  bestNote: string | null;
  criticalNote: string | null;
  maxDeviation: number;
  minDeviation: number;
  validSeconds: number;
  inTuneSeconds: number;
  outOfTuneSeconds: number;
  corrections: number;
  samples: number;
}

export interface AnalysisResult {
  id: string;
  projectId: string | null;
  createdAt: number;
  score: ScoreResult;
  points: Array<{ t: number; midi: number; cents: number; confidence: number; duration: number }>;
  targetPoints: Array<{ t: number; midi: number }>;
}

export interface TrainingSession {
  id: string;
  mode: "free" | "scale" | "pitch-match" | "melody" | "playback" | "recording";
  projectId: string | null;
  startedAt: number;
  endedAt: number | null;
  score: ScoreResult | null;
}

export interface AppSettings {
  theme: "dark" | "high-contrast";
  reducedMotion: boolean;
  largeControls: boolean;
  expertMode: boolean;
  fps: number;
  particles: boolean;
  audio: AudioSettings;
  effects: EffectSettings;
  onboardingDone: boolean;
}

export type ToastKind = "success" | "info" | "warning" | "error";

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  text: string;
}
