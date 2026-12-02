import type { EffectSettings, AudioSettings, PitchData, RecordingMode, TrackMeta } from "../types";
import { DEFAULT_AUDIO, DEFAULT_EFFECTS } from "./defaults";
import { estimateBpm } from "./dsp/bpm";
import { estimateKey } from "./dsp/key";
import { transformPitch } from "./dsp/transform";
import { encodeWav } from "./dsp/wav";
import { detectPitchYIN, frequencyToCents, frequencyToMidi, midiToNoteName } from "./dsp/pitch";
const workletUrl = (name: string): string => new URL(`worklets/${name}.js`, document.baseURI).href;

export interface EngineCallbacks {
  onPitch?: (data: PitchData) => void;
  onMeter?: (data: { peak: number; rms: number; lufs: number; clipping: number }) => void;
  onState?: (state: { context: string; microphones: number; playback: boolean }) => void;
}

export interface EngineDiagnostics {
  contextState: string;
  sampleRate: number;
  baseLatency: number;
  outputLatency: number;
  audioWorklet: boolean;
  channels: number;
  bufferSize: string;
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private inputGain: GainNode | null = null;
  private highPass: BiquadFilterNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqPresence: BiquadFilterNode | null = null;
  private eqAir: BiquadFilterNode | null = null;
  private deesser: BiquadFilterNode | null = null;
  private deesserGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private delay: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private pitchProcessor: AudioWorkletNode | null = null;
  private meterProcessor: AudioWorkletNode | null = null;
  private correctionProcessor: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private pitchSilence: GainNode | null = null;
  private monitorGain: GainNode | null = null;
  private master: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private recordingDestination: MediaStreamAudioDestinationNode | null = null;
  private playbackSource: AudioBufferSourceNode | null = null;
  private playbackGain: GainNode | null = null;
  private playbackPan: StereoPannerNode | null = null;
  private trackBuffer: AudioBuffer | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private workletsReady = false;
  private workletsAvailable = false;
  private fallbackAnalyser: AnalyserNode | null = null;
  private fallbackFrame = 0;
  private fallbackLast = 0;
  private effects: EffectSettings = DEFAULT_EFFECTS;
  private audio: AudioSettings = DEFAULT_AUDIO;
  private callbacks: EngineCallbacks;
  private startedAt = 0;
  private offset = 0;
  private playing = false;
  private loop = { start: 0, end: 0, enabled: false };

  constructor(callbacks: EngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  get contextState(): string {
    return this.context?.state ?? "closed";
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get currentTime(): number {
    if (!this.context || !this.playing) return this.offset;
    return this.offset + (this.context.currentTime - this.startedAt);
  }

  get trackDuration(): number {
    return this.trackBuffer?.duration ?? 0;
  }

  private ensureContext(): AudioContext {
    if (!this.context || this.context.state === "closed") {
      const context = new AudioContext({ latencyHint: this.audio.latencyHint });
      this.context = context;
      this.workletsReady = false;
      this.workletsAvailable = false;
      if (this.fallbackFrame) cancelAnimationFrame(this.fallbackFrame);
      this.fallbackFrame = 0;
      this.fallbackAnalyser = null;
      this.pitchProcessor = null;
      this.meterProcessor = null;
      this.correctionProcessor = null;
      this.silentDestination = null;
      this.buildGraph(context);
    }
    return this.context;
  }

  private ramp(param: AudioParam, value: number, time = 0.03): void {
    const context = this.ensureContext();
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, Math.max(0.005, time / 3));
  }

  private buildGraph(context: AudioContext): void {
    this.inputGain = context.createGain();
    this.highPass = context.createBiquadFilter();
    this.highPass.type = "highpass";
    this.eqLow = context.createBiquadFilter();
    this.eqLow.type = "lowshelf";
    this.eqLow.frequency.value = 120;
    this.eqMid = context.createBiquadFilter();
    this.eqMid.type = "peaking";
    this.eqMid.frequency.value = 1000;
    this.eqPresence = context.createBiquadFilter();
    this.eqPresence.type = "peaking";
    this.eqPresence.frequency.value = 3500;
    this.eqAir = context.createBiquadFilter();
    this.eqAir.type = "highshelf";
    this.eqAir.frequency.value = 10000;
    this.deesser = context.createBiquadFilter();
    this.deesser.type = "peaking";
    this.deesser.frequency.value = 7000;
    this.deesser.Q.value = 1.4;
    this.deesserGain = context.createGain();
    this.compressor = context.createDynamicsCompressor();
    this.convolver = context.createConvolver();
    this.reverbWet = context.createGain();
    this.delay = context.createDelay(2);
    this.delayFeedback = context.createGain();
    this.delayWet = context.createGain();
    this.monitorGain = context.createGain();
    this.monitorGain.gain.value = 0;
    this.master = context.createGain();
    this.limiter = context.createDynamicsCompressor();
    this.limiter.threshold.value = -1;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.1;
    this.recordingDestination = context.createMediaStreamDestination();
    this.playbackGain = context.createGain();
    this.playbackPan = context.createStereoPanner();
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.75;
    this.pitchSilence = context.createGain();
    this.pitchSilence.gain.value = 0;

    this.inputGain.connect(this.highPass);
    this.highPass.connect(this.eqLow);
    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.eqPresence);
    this.eqPresence.connect(this.eqAir);
    this.eqAir.connect(this.deesser);
    this.deesser.connect(this.deesserGain);
    this.deesserGain.connect(this.compressor);
    this.compressor.connect(this.monitorGain);
    this.compressor.connect(this.convolver);
    this.convolver.connect(this.reverbWet);
    this.compressor.connect(this.delay);
    this.delay.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delay);
    this.delay.connect(this.delayWet);
    this.inputGain.connect(this.pitchSilence);

    this.monitorGain.connect(this.master);
    this.reverbWet.connect(this.monitorGain);
    this.delayWet.connect(this.monitorGain);
    this.playbackGain.connect(this.playbackPan);
    this.playbackPan.connect(this.master);
    this.master.connect(this.limiter);
    this.limiter.connect(context.destination);
    this.limiter.connect(this.recordingDestination);
    this.limiter.connect(this.analyser);
    this.pitchSilence.connect(context.destination);

    this.updateImpulse("studio", this.effects.reverb.decay);
    this.applyEffects(this.effects);
    context.onstatechange = () => this.emitState();
  }

  private emitState(): void {
    this.callbacks.onState?.({
      context: this.context?.state ?? "closed",
      microphones: this.stream?.getAudioTracks().length ?? 0,
      playback: this.playing,
    });
  }

  async resume(): Promise<void> {
    const context = this.ensureContext();
    if (context.state !== "running") await context.resume();
    this.emitState();
  }

  private async ensureWorklets(context: AudioContext): Promise<void> {
    if (this.workletsReady) return;
    if (!context.audioWorklet) { this.startFallbackAnalysis(context); return; }
    try {
      await Promise.all([
        context.audioWorklet.addModule(workletUrl("pitch-processor")),
        context.audioWorklet.addModule(workletUrl("meter-processor")),
        context.audioWorklet.addModule(workletUrl("pitch-correction-processor")),
      ]);
    } catch {
      this.startFallbackAnalysis(context);
      return;
    }
    this.workletsAvailable = true;
    this.correctionProcessor = new AudioWorkletNode(context, "pitch-correction-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    if (this.highPass && this.eqLow) {
      try { this.highPass.disconnect(this.eqLow); } catch { /* conexão já substituída */ }
      this.highPass.connect(this.correctionProcessor);
      this.correctionProcessor.connect(this.eqLow);
    }
    this.pitchProcessor = new AudioWorkletNode(context, "pitch-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.meterProcessor = new AudioWorkletNode(context, "meter-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    this.pitchProcessor.port.onmessage = (event: MessageEvent) => {
      const data = event.data as Omit<PitchData, "clarity"> & { type: string };
      if (data.type !== "pitch") return;
      const db = 20 * Math.log10(Math.max(1e-6, data.rms));
      const gate = this.audio.noiseGateDb;
      const clarity = db < gate ? 0 : Math.max(0, Math.min(1, (data.confidence - 0.4) / 0.6));
      this.callbacks.onPitch?.({ ...data, clarity });
    };
    this.meterProcessor.port.onmessage = (event: MessageEvent) => {
      const data = event.data as { type: string; peak: number; rms: number; lufs: number; clipping: number };
      if (data.type === "meter") this.callbacks.onMeter?.({ peak: data.peak, rms: data.rms, lufs: data.lufs, clipping: data.clipping });
    };
    this.inputGain?.connect(this.pitchProcessor);
    this.pitchProcessor.connect(this.pitchSilence!);
    this.master?.connect(this.meterProcessor);
    this.meterProcessor.connect(this.ensureSilentDestination(context));
    this.workletsReady = true;
  }

  private startFallbackAnalysis(context: AudioContext): void {
    this.workletsReady = true;
    this.workletsAvailable = false;
    this.fallbackAnalyser = context.createAnalyser();
    this.fallbackAnalyser.fftSize = 2048;
    this.inputGain?.connect(this.fallbackAnalyser);
    this.fallbackAnalyser.connect(this.pitchSilence!);
    const buffer = new Float32Array(2048);
    const tick = (): void => {
      this.fallbackFrame = requestAnimationFrame(tick);
      const now = performance.now();
      if (now - this.fallbackLast < 33 || !this.fallbackAnalyser) return;
      this.fallbackLast = now;
      this.fallbackAnalyser.getFloatTimeDomainData(buffer);
      let peak = 0;
      let sum = 0;
      let clipping = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const value = buffer[i];
        peak = Math.max(peak, Math.abs(value));
        sum += value * value;
        if (Math.abs(value) >= 0.99) clipping += 1;
      }
      const rms = Math.sqrt(sum / buffer.length);
      const db = 20 * Math.log10(Math.max(1e-6, rms));
      const { frequency, confidence } = detectPitchYIN(buffer, context.sampleRate);
      const midi = frequency > 0 ? frequencyToMidi(frequency) : 0;
      const { note, octave } = midi > 0 ? midiToNoteName(midi) : { note: "C" as PitchData["note"], octave: 0 };
      const clarity = db < this.audio.noiseGateDb ? 0 : Math.max(0, Math.min(1, (confidence - 0.4) / 0.6));
      this.callbacks.onPitch?.({
        frequency, midi, note, octave,
        cents: midi > 0 ? (midi - Math.round(midi)) * 100 : 0,
        confidence, rms, peak, clarity, timestamp: context.currentTime,
      });
      this.callbacks.onMeter?.({ peak, rms, lufs: db - 0.691, clipping });
    };
    this.fallbackFrame = requestAnimationFrame(tick);
  }

  private silentDestination: GainNode | null = null;
  private ensureSilentDestination(context: AudioContext): GainNode {
    if (!this.silentDestination) {
      this.silentDestination = context.createGain();
      this.silentDestination.gain.value = 0;
      this.silentDestination.connect(context.destination);
    }
    return this.silentDestination;
  }

  async enableMicrophone(deviceId?: string | null): Promise<void> {
    const context = this.ensureContext();
    await this.resume();
    await this.ensureWorklets(context);
    this.disableMicrophone();
    const selectedId = deviceId ?? this.audio.inputDeviceId ?? null;
    const constraints: MediaStreamConstraints = {
      audio: {
        deviceId: selectedId ? { exact: selectedId } : undefined,
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.stream = stream;
    this.micSource = context.createMediaStreamSource(stream);
    this.micSource.connect(this.inputGain!);
    if (!this.workletsAvailable && this.fallbackAnalyser && !this.fallbackFrame) this.startFallbackAnalysis(context);
    this.emitState();
  }

  disableMicrophone(): void {
    if (this.fallbackFrame) { cancelAnimationFrame(this.fallbackFrame); this.fallbackFrame = 0; }
    this.micSource?.disconnect();
    this.micSource = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.emitState();
  }

  setAudioSettings(settings: AudioSettings): void {
    this.audio = settings;
    if (this.inputGain) this.ramp(this.inputGain.gain, settings.inputGain);
    if (this.monitorGain) this.ramp(this.monitorGain.gain, settings.monitorEnabled ? 1 : 0, 0.08);
  }

  setMonitor(enabled: boolean): void {
    this.audio.monitorEnabled = enabled;
    if (this.monitorGain) this.ramp(this.monitorGain.gain, enabled ? 1 : 0, 0.08);
  }

  private updateImpulse(preset: string, decay: number): void {
    const context = this.context;
    const convolver = this.convolver;
    if (!context || !convolver) return;
    const scale = preset === "hall" ? 2.4 : preset === "plate" ? 1.7 : preset === "room" ? 0.8 : 1.2;
    const duration = Math.max(0.2, Math.min(6, decay * scale));
    const length = Math.floor(context.sampleRate * duration);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const envelope = Math.pow(1 - i / length, 2.6);
        data[i] = (Math.random() * 2 - 1) * envelope;
      }
    }
    convolver.buffer = impulse;
  }

  applyEffects(settings: EffectSettings): void {
    this.effects = settings;
    const highPass = this.highPass;
    if (highPass) {
      highPass.type = "highpass";
      this.ramp(highPass.frequency, settings.highPassEnabled ? settings.highPassHz : 20);
    }
    const bands = [this.eqLow, this.eqMid, this.eqPresence, this.eqAir];
    const gains = [settings.eq.low, settings.eq.mid, settings.eq.presence, settings.eq.air];
    bands.forEach((band, index) => {
      if (!band) return;
      this.ramp(band.gain, settings.eq.bypass[index] ? 0 : gains[index]);
    });
    if (this.compressor) {
      this.ramp(this.compressor.threshold, settings.compressor.threshold);
      this.ramp(this.compressor.ratio, settings.compressor.ratio);
      this.ramp(this.compressor.attack, settings.compressor.attack);
      this.ramp(this.compressor.release, settings.compressor.release);
      this.ramp(this.compressor.knee, settings.compressor.enabled ? 6 : 30);
    }
    if (this.deesser && this.deesserGain) {
      this.ramp(this.deesserGain.gain, settings.deEsser.enabled ? 1 - settings.deEsser.amount * 0.5 : 1);
    }
    if (this.convolver && this.context) {
      const signature = `${settings.reverb.preset}:${settings.reverb.decay}`;
      if (this.lastImpulse !== signature) {
        this.updateImpulse(settings.reverb.preset, settings.reverb.decay);
        this.lastImpulse = signature;
      }
    }
    if (this.reverbWet) this.ramp(this.reverbWet.gain, settings.reverb.enabled ? settings.reverb.mix : 0);
    if (this.delay && this.context) {
      const divisions: Record<string, number> = { "1/4": 1, "1/8": 0.5, "1/8d": 0.75, "1/16": 0.25 };
      const time = settings.delay.sync && this.currentBpm > 0
        ? (60 / this.currentBpm) * (divisions[settings.delay.division] ?? 1)
        : settings.delay.time;
      this.ramp(this.delay.delayTime, Math.max(0.01, Math.min(2, time)));
    }
    if (this.delayFeedback) this.ramp(this.delayFeedback.gain, Math.min(0.85, settings.delay.feedback));
    if (this.delayWet) this.ramp(this.delayWet.gain, settings.delay.enabled ? settings.delay.mix : 0);
    this.correctionProcessor?.port.postMessage({
      mode: settings.pitchCorrection.enabled ? settings.pitchCorrection.mode : "off",
      key: settings.pitchCorrection.key,
      scale: settings.pitchCorrection.scale,
      retune: settings.pitchCorrection.retune,
    });
    if (this.limiter) this.ramp(this.limiter.threshold, settings.limiterEnabled ? -1 : 0);
    if (this.master) this.ramp(this.master.gain, settings.masterGain);
    if (this.playbackGain) this.ramp(this.playbackGain.gain, 1);
  }

  private lastImpulse = "";
  private currentBpm = 0;
  setBpm(bpm: number): void {
    this.currentBpm = bpm;
  }

  gainReduction(): number {
    return this.compressor ? this.compressor.reduction : 0;
  }

  async loadTrack(blob: Blob, name: string): Promise<{ buffer: AudioBuffer; meta: TrackMeta }> {
    const context = this.ensureContext();
    const bytes = await blob.arrayBuffer();
    const buffer = await context.decodeAudioData(bytes);
    this.trackBuffer = buffer;
    this.offset = 0;
    const mono = this.toMono(buffer);
    const bpm = estimateBpm(mono, buffer.sampleRate);
    const key = estimateKey(mono, buffer.sampleRate);
    const peaks = this.computePeaks(mono, 1200);
    return {
      buffer,
      meta: {
        id: crypto.randomUUID(),
        name,
        fileName: name,
        mimeType: blob.type || "audio/*",
        size: blob.size,
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels,
        bpm: bpm.bpm,
        bpmConfidence: bpm.confidence,
        key: key.key,
        keyScale: key.scale,
        keyConfidence: key.confidence,
        createdAt: Date.now(),
        favorite: false,
        peaks,
      },
    };
  }

  private toMono(buffer: AudioBuffer): Float32Array {
    const length = buffer.length;
    const output = new Float32Array(length);
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) output[i] += data[i] / buffer.numberOfChannels;
    }
    return output;
  }

  computePeaks(samples: Float32Array, count: number): number[] {
    const peaks: number[] = [];
    const bucket = Math.max(1, Math.floor(samples.length / count));
    for (let i = 0; i < samples.length; i += bucket) {
      let max = 0;
      for (let j = i; j < Math.min(i + bucket, samples.length); j += 1) max = Math.max(max, Math.abs(samples[j]));
      peaks.push(max);
    }
    return peaks;
  }

  waveformOfTrack(): Float32Array {
    return this.trackBuffer ? this.toMono(this.trackBuffer) : new Float32Array(0);
  }

  setTrackBuffer(buffer: AudioBuffer): void {
    this.trackBuffer = buffer;
  }

  async makeTransformedBuffer(semitones: number, rate: number): Promise<AudioBuffer | null> {
    if (!this.trackBuffer || !this.context) return null;
    const channels: Float32Array[] = [];
    for (let i = 0; i < this.trackBuffer.numberOfChannels; i += 1) {
      channels.push(transformPitch(this.trackBuffer.getChannelData(i), semitones, rate));
    }
    const frames = Math.max(...channels.map((channel) => channel.length));
    const output = this.context.createBuffer(channels.length, frames, this.trackBuffer.sampleRate);
    channels.forEach((channel, index) => output.copyToChannel(channel as Float32Array<ArrayBuffer>, index));
    return output;
  }

  play(from?: number): void {
    const context = this.ensureContext();
    if (!this.trackBuffer) throw new Error("Importe um playback antes de reproduzir.");
    this.stop();
    const source = context.createBufferSource();
    source.buffer = this.trackBuffer;
    source.connect(this.playbackGain!);
    const start = from ?? this.offset;
    source.start(0, start);
    if (this.loop.enabled && this.loop.end > this.loop.start) {
      source.loop = true;
      source.loopStart = this.loop.start;
      source.loopEnd = this.loop.end;
    }
    source.onended = () => {
      if (this.playbackSource === source && !source.loop) {
        this.playing = false;
        this.offset = 0;
        this.emitState();
      }
    };
    this.playbackSource = source;
    this.startedAt = context.currentTime;
    this.offset = start;
    this.playing = true;
    this.emitState();
  }

  pause(): void {
    if (!this.playing) return;
    this.offset = this.currentTime;
    this.stopSource();
    this.playing = false;
    this.emitState();
  }

  stop(): void {
    this.stopSource();
    this.playing = false;
    this.offset = 0;
    this.emitState();
  }

  private stopSource(): void {
    if (!this.playbackSource) return;
    try { this.playbackSource.onended = null; this.playbackSource.stop(); } catch { /* já parado */ }
    this.playbackSource.disconnect();
    this.playbackSource = null;
  }

  seek(seconds: number): void {
    const duration = this.trackDuration;
    const target = Math.max(0, Math.min(duration, seconds));
    this.offset = target;
    if (this.playing) this.play(target);
  }

  setLoop(start: number, end: number, enabled: boolean): void {
    this.loop = { start, end, enabled };
    if (this.playing && this.playbackSource) {
      this.playbackSource.loop = enabled && end > start;
      this.playbackSource.loopStart = start;
      this.playbackSource.loopEnd = end;
    }
  }

  setPlaybackVolume(value: number): void {
    if (this.playbackGain) this.ramp(this.playbackGain.gain, value);
  }

  setPlaybackPan(value: number): void {
    if (this.playbackPan) this.ramp(this.playbackPan.pan, value);
  }

  startRecording(_mode: RecordingMode): void {
    const destination = this.recordingDestination;
    const context = this.ensureContext();
    if (!destination || typeof MediaRecorder === "undefined") throw new Error("Gravação não suportada neste navegador.");
    const types = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
    const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
    this.recordedChunks = [];
    this.mediaRecorder = new MediaRecorder(destination.stream, mimeType ? { mimeType } : undefined);
    this.mediaRecorder.ondataavailable = (event) => { if (event.data.size > 0) this.recordedChunks.push(event.data); };
    this.mediaRecorder.start(250);
    this.offset = context.currentTime;
  }

  async stopRecording(): Promise<{ blob: Blob; duration: number }> {
    const recorder = this.mediaRecorder;
    if (!recorder) throw new Error("Nenhuma gravação em andamento.");
    const duration = Math.max(0, (this.context?.currentTime ?? 0) - this.offset);
    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
    });
    const type = recorder.mimeType || "audio/webm";
    const blob = new Blob(this.recordedChunks, { type });
    this.mediaRecorder = null;
    this.recordedChunks = [];
    return { blob, duration };
  }

  async renderRecordingWav(blob: Blob): Promise<Blob> {
    const context = this.ensureContext();
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels: Float32Array[] = [];
    for (let i = 0; i < buffer.numberOfChannels; i += 1) channels.push(buffer.getChannelData(i));
    return encodeWav(channels, buffer.sampleRate);
  }

  exportTrackWav(sampleRate = 48000): Blob {
    if (!this.trackBuffer) throw new Error("Nenhum playback carregado.");
    const channels: Float32Array[] = [];
    for (let i = 0; i < this.trackBuffer.numberOfChannels; i += 1) channels.push(this.trackBuffer.getChannelData(i));
    return encodeWav(channels, sampleRate === this.trackBuffer.sampleRate ? sampleRate : this.trackBuffer.sampleRate);
  }

  makeGhostTone(midi: number, duration: number, type: OscillatorType = "sine"): void {
    const context = this.ensureContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = midiToFrequencyLocal(midi, this.audio.referenceA);
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(this.master!);
    oscillator.start();
    oscillator.stop(context.currentTime + duration + 0.05);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  getSpectrum(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  gainReductionValue(): number {
    return this.gainReduction();
  }

  diagnostics(): EngineDiagnostics {
    const context = this.context;
    return {
      contextState: context?.state ?? "closed",
      sampleRate: context?.sampleRate ?? 0,
      baseLatency: context?.baseLatency ?? 0,
      outputLatency: context?.outputLatency ?? 0,
      audioWorklet: this.workletsAvailable,
      channels: context?.destination.channelCount ?? 0,
      bufferSize: context ? `${Math.round((context.baseLatency || 0) * context.sampleRate)} amostras` : "—",
    };
  }
}

function midiToFrequencyLocal(midi: number, reference: number): number {
  return reference * Math.pow(2, (midi - 69) / 12);
}

export function pitchToDisplay(frequency: number, referenceA = 440): { midi: number; note: string; cents: number } {
  if (frequency <= 0) return { midi: 0, note: "—", cents: 0 };
  const midi = frequencyToMidi(frequency, referenceA);
  const { note, octave } = midiToNoteName(midi);
  return { midi, note: `${note}${octave}`, cents: frequencyToCents(frequency, midiToFrequencyLocal(Math.round(midi), referenceA), referenceA) };
}
