import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { engine } from "../audio/engine";
import { livePitch, useStudio } from "../store/useStudio";
import { PitchCanvas } from "../canvas/PitchCanvas";
import { Button, MetricCard } from "../components/ui";
import { calculateScore, type ScoreSample } from "../audio/dsp/score";
import { frequencyToMidi, midiToFrequency, midiToNoteName, nearestScaleNote, NOTE_NAMES } from "../audio/dsp/pitch";
import type { AnalysisResult, NoteName, ScaleType } from "../types";

type Mode = "free" | "scale" | "pitch-match" | "melody" | "playback" | "recording";

export function TrainingPage() {
  const profiles = useStudio((state) => state.profiles);
  const [mode, setMode] = useState<Mode>("pitch-match");
  const [key, setKey] = useState<NoteName>("C");
  const [scale, setScale] = useState<ScaleType>("major");
  const [target, setTarget] = useState(60);
  const [sequence] = useState<number[]>([60, 62, 64, 67, 64]);
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const samples = useRef<ScoreSample[]>([]);
  const points = useRef<AnalysisResult["points"]>([]);
  const targets = useRef<AnalysisResult["targetPoints"]>([]);
  const lastSample = useRef(0);
  const reference = useStudio((state) => state.settings.audio.referenceA);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const pitch = livePitch.current;
      const now = performance.now() / 1000;
      if (!pitch || pitch.clarity < 0.35 || pitch.frequency <= 0) return;
      const duration = Math.min(0.2, Math.max(0, now - lastSample.current));
      lastSample.current = now;
      const midi = frequencyToMidi(pitch.frequency, reference);
      const targetMidi = mode === "free" ? Math.round(midi) : target;
      const cents = (midi - targetMidi) * 100;
      samples.current.push({ cents, confidence: pitch.confidence, duration, midi });
      points.current.push({ t: now, midi, cents, confidence: pitch.confidence, duration });
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, target, mode, reference]);

  const playTarget = (midi: number): void => { engine.makeGhostTone(midi, 0.7); };

  const start = (): void => {
    samples.current = []; points.current = []; targets.current = []; setStep(0); setStartedAt(performance.now() / 1000); setRunning(true);
    const first = mode === "scale" ? nearestScaleNote(60, key, scale) : mode === "melody" ? sequence[0] : 60;
    setTarget(first); targets.current = [{ t: 0, midi: first }];
    playTarget(first);
  };

  const next = (): void => {
    const nextMidi = mode === "scale"
      ? nearestScaleNote(target + 1 + Math.floor(Math.random() * 3), key, scale)
      : mode === "melody" ? sequence[(step + 1) % sequence.length] : nearestScaleNote(55 + Math.floor(Math.random() * 20), key, scale);
    const index = step + 1;
    setStep(index);
    setTarget(nextMidi);
    targets.current = [...targets.current, { t: performance.now() / 1000 - startedAt, midi: nextMidi }];
    playTarget(nextMidi);
  };

  const finish = async (): Promise<void> => {
    setRunning(false);
    const seconds = Math.max(1, performance.now() / 1000 - startedAt);
    const score = calculateScore(samples.current, seconds);
    const analysis: AnalysisResult = { id: crypto.randomUUID(), projectId: useStudio.getState().currentProjectId, createdAt: Date.now(), score, points: points.current, targetPoints: targets.current };
    await useStudio.getState().addAnalysis(analysis);
    await useStudio.getState().addSession({ id: crypto.randomUUID(), mode, projectId: analysis.projectId, startedAt: Date.now() - seconds * 1000, endedAt: Date.now(), score });
    useStudio.getState().toast("success", `Treino concluído: score ${score.score}%.`);
  };

  const profile = profiles[0];
  const targetName = midiToNoteName(target);
  const targetHz = midiToFrequency(target, reference);

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold">Treino</h1><p className="text-text-secondary">Pitch Match, escalas e melodias com referência gerada localmente.</p></header>
    <section className="panel flex flex-wrap items-center gap-3 p-5">
      {(["pitch-match", "scale", "melody", "free", "playback", "recording"] as Mode[]).map((item) => <Button key={item} variant={mode === item ? "primary" : "ghost"} onClick={() => setMode(item)}>{item.replace("-", " ")}</Button>)}
      <select aria-label="Tom do treino" value={key} onChange={(event) => setKey(event.target.value as NoteName)} className="rounded-lg border border-white/10 bg-background p-3">{NOTE_NAMES.map((note) => <option key={note}>{note}</option>)}</select>
      <select aria-label="Escala" value={scale} onChange={(event) => setScale(event.target.value as ScaleType)} className="rounded-lg border border-white/10 bg-background p-3"><option value="major">Major</option><option value="minor">Minor</option><option value="chromatic">Chromatic</option></select>
    </section>

    <section className="panel h-[420px] p-3"><PitchCanvas targets={targets.current} duration={20} lowMidi={48} highMidi={76} /></section>

    <section className="grid gap-4 md:grid-cols-4">
      <MetricCard label="Nota alvo" value={`${targetName.note}${targetName.octave}`} sub={`${targetHz.toFixed(2)} Hz`} color="text-purple" />
      <MetricCard label="Sua nota" value={livePitch.current?.frequency ? `${livePitch.current.note}${livePitch.current.octave}` : "—"} sub={livePitch.current?.frequency ? `${livePitch.current.frequency.toFixed(1)} Hz` : undefined} color="text-cyan" />
      <MetricCard label="Cents" value={livePitch.current ? `${livePitch.current.cents > 0 ? "+" : ""}${Math.round(livePitch.current.cents)}` : "—"} />
      <MetricCard label="Extensão" value={profile ? `${profile.lowestNote}–${profile.highestNote}` : "—"} />
    </section>

    <section className="panel flex flex-wrap items-center gap-3 p-5">
      <Button disabled={running} onClick={start}><Play size={16} /> Iniciar treino</Button>
      <Button variant="ghost" disabled={!running} onClick={next}>Próxima nota</Button>
      <Button variant="danger" disabled={!running} onClick={() => void finish()}><Square size={16} /> Finalizar e salvar</Button>
      <Button variant="ghost" onClick={() => playTarget(target)}>Ouvir alvo</Button>
      {mode === "melody" && <span className="readout text-cyan">Sequência: {sequence.map((midi) => `${midiToNoteName(midi).note}${midiToNoteName(midi).octave}`).join(" — ")}</span>}
    </section>
  </div>;
}
