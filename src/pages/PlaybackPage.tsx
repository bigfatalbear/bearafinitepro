import { useEffect, useState } from "react";
import { Pause, Play, Square, Repeat, SkipBack, Upload } from "lucide-react";
import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import { loadBlob, putItem } from "../db/database";
import { Button, Fader, Knob } from "../components/ui";
import { WaveformCanvas } from "../canvas/WaveformCanvas";
import { SpectrumCanvas } from "../canvas/SpectrumCanvas";
import { importAudioFile } from "../utils/audio";
import { NOTE_NAMES, noteNameToMidi } from "../audio/dsp/pitch";
import type { NoteName, Project, ScaleType, TrackMeta } from "../types";

function emptyProject(): Project {
  return { id: crypto.randomUUID(), name: "Treino Vocal 01", trackId: null, key: "C", scale: "chromatic", bpm: 0, transpose: 0, tempoRate: 1, loopStart: 0, loopEnd: 0, loopEnabled: false, effects: useStudio.getState().settings.effects, profileId: null, createdAt: Date.now(), updatedAt: Date.now() };
}

export function PlaybackPage() {
  const tracks = useStudio((state) => state.tracks);
  const projects = useStudio((state) => state.projects);
  const profiles = useStudio((state) => state.profiles);
  const currentTrackId = useStudio((state) => state.currentTrackId);
  const currentProjectId = useStudio((state) => state.currentProjectId);
  const settings = useStudio((state) => state.settings);
  const toast = useStudio((state) => state.toast);
  const [project, setProject] = useState<Project>(() => projects.find((item) => item.id === currentProjectId) ?? emptyProject());
  const [track, setTrack] = useState<TrackMeta | null>(() => tracks.find((item) => item.id === currentTrackId) ?? null);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [pan, setPan] = useState(0);
  const [semitones, setSemitones] = useState(0);
  const [rate, setRate] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => { setPosition(engine.currentTime); setPlaying(engine.isPlaying); }, 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => { engine.applyEffects(project.effects); }, [project.effects]);

  const persist = async (next: Project): Promise<void> => {
    const updated = { ...next, updatedAt: Date.now() };
    setProject(updated);
    await useStudio.getState().saveProject(updated);
  };

  const openTrack = async (meta: TrackMeta): Promise<void> => {
    const blob = await loadBlob(meta.blobId ?? "");
    if (!blob) { toast("error", "Áudio não encontrado no armazenamento local."); return; }
    const result = await engine.loadTrack(blob, meta.name);
    result.meta.id = meta.id;
    result.meta.bpm = meta.bpm;
    result.meta.key = meta.key;
    result.meta.keyScale = meta.keyScale;
    result.meta.favorite = meta.favorite;
    setTrack(result.meta);
    engine.setBpm(meta.bpm);
    useStudio.getState().setCurrentTrack(meta.id);
  };

  const applyTransform = async (nextSemitones: number, nextRate: number): Promise<void> => {
    setBusy(true);
    try {
      const buffer = await engine.makeTransformedBuffer(nextSemitones, nextRate);
      if (!buffer) throw new Error("Nenhum playback carregado.");
      engine.setTrackBuffer(buffer);
      await persist({ ...project, transpose: nextSemitones, tempoRate: nextRate });
      toast("success", `Transposição ${nextSemitones >= 0 ? "+" : ""}${nextSemitones} e tempo ${nextRate.toFixed(2)}x aplicados.`);
    } catch (error) { toast("error", error instanceof Error ? error.message : "Falha ao processar áudio."); }
    finally { setBusy(false); }
  };

  const adaptToVoice = (): void => {
    const profile = profiles[0];
    if (!profile) { toast("warning", "Calibre sua voz em Configurações primeiro."); return; }
    const low = noteNameToMidi(profile.comfortableLow);
    const high = noteNameToMidi(profile.comfortableHigh);
    const tonic = noteNameToMidi(track?.key ?? "C");
    const center = (low + high) / 2;
    const suggested = Math.max(-12, Math.min(12, Math.round(center - (tonic + 12))));
    setSemitones(suggested);
    toast("info", `Recomendação: ${suggested >= 0 ? "+" : ""}${suggested} semitons para sua extensão.`);
  };

  const updateEffect = <K extends keyof typeof project.effects>(key: K, value: (typeof project.effects)[K]): void => {
    void persist({ ...project, effects: { ...project.effects, [key]: value } });
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold">Playback</h1><p className="text-text-secondary">Importe, analise, transponha e acompanhe com seu playback.</p></div>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-cyan/40 bg-cyan/15 px-4 py-2 text-sm font-semibold text-cyan"><Upload size={16} /> Importar áudio
        <input type="file" accept="audio/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importAudioFile(file).then((meta) => { if (meta) { setTrack(meta); void openTrack(meta); } }); }} /></label></header>

    {!track ? <div className="panel p-8 text-center text-text-secondary">Importe um arquivo ou selecione um playback da biblioteca para começar.</div> : <>
      <section className="panel space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3 text-sm"><strong>{track.name}</strong><span className="text-text-secondary">{track.duration.toFixed(1)}s · {track.sampleRate} Hz · {track.channels} ch · {(track.size / 1048576).toFixed(1)} MB</span></div>
        <WaveformCanvas peaks={track.peaks} position={position} duration={engine.trackDuration || track.duration} loopStart={project.loopStart} loopEnd={project.loopEnd} onSeek={(seconds) => engine.seek(seconds)}
          onMarker={(which, seconds) => void persist({ ...project, [which === "start" ? "loopStart" : "loopEnd"]: Number(seconds.toFixed(3)) })} />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => { if (playing) engine.pause(); else engine.play(); }}>{playing ? <><Pause size={16} /> Pausar</> : <><Play size={16} /> Reproduzir</>}</Button>
          <Button variant="ghost" onClick={() => engine.stop()}><Square size={16} /> Parar</Button>
          <Button variant="ghost" onClick={() => engine.seek(0)}><SkipBack size={16} /> Início</Button>
          <Button variant={project.loopEnabled ? "primary" : "ghost"} onClick={() => { const enabled = !project.loopEnabled; engine.setLoop(project.loopStart, project.loopEnd, enabled); void persist({ ...project, loopEnabled: enabled }); }}><Repeat size={16} /> Loop</Button>
          <Button variant="ghost" onClick={() => void persist({ ...project, loopStart: Number(position.toFixed(3)) })}>A = {project.loopStart.toFixed(2)}s</Button>
          <Button variant="ghost" onClick={() => void persist({ ...project, loopEnd: Number(position.toFixed(3)) })}>B = {project.loopEnd.toFixed(2)}s</Button>
          <span className="readout text-cyan">{position.toFixed(2)}s</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="panel space-y-4 p-5"><h2 className="font-semibold">Análise</h2>
          <div className="readout text-2xl text-cyan">{track.bpm || "—"} <span className="text-sm text-text-secondary">BPM · confiança {Math.round(track.bpmConfidence * 100)}%</span></div>
          <div className="flex items-center gap-3"><Button variant="ghost" onClick={() => { const bpm = Math.max(40, track.bpm - 1); setTrack({ ...track, bpm }); engine.setBpm(bpm); void putItem("tracks", { ...track, bpm }).then(() => useStudio.getState().setTracks(tracks.map((item) => item.id === track.id ? { ...item, bpm } : item))); }}>−</Button>
            <span className="readout text-xl">{track.bpm}</span><Button variant="ghost" onClick={() => { const bpm = track.bpm + 1; setTrack({ ...track, bpm }); engine.setBpm(bpm); void putItem("tracks", { ...track, bpm }).then(() => useStudio.getState().setTracks(tracks.map((item) => item.id === track.id ? { ...item, bpm } : item))); }}>+</Button></div>
          <div className="text-sm">Tom provável: <strong className="text-cyan">{track.key} {track.keyScale}</strong> ({Math.round(track.keyConfidence * 100)}%)</div>
          <select aria-label="Tom" value={track.key} onChange={(event) => { const key = event.target.value as NoteName; setTrack({ ...track, key }); void putItem("tracks", { ...track, key }); }} className="w-full rounded-lg border border-white/10 bg-background p-3">
            {NOTE_NAMES.map((note) => <option key={note}>{note}</option>)}
          </select>
        </section>

        <section className="panel space-y-4 p-5"><h2 className="font-semibold">Transposição</h2>
          <input aria-label="Semitons" type="range" min={-12} max={12} value={semitones} onChange={(event) => setSemitones(Number(event.target.value))} className="w-full" />
          <div className="readout text-2xl text-cyan">{semitones >= 0 ? "+" : ""}{semitones} semitons</div>
          <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void applyTransform(semitones, rate)}>Aplicar</Button><Button variant="ghost" onClick={adaptToVoice}>Adaptar à minha voz</Button></div>
          <h3 className="label pt-2">Tempo (sem alterar pitch)</h3>
          <div className="flex flex-wrap gap-2">{[0.5, 0.75, 1, 1.25, 1.5].map((value) => <Button key={value} variant={rate === value ? "primary" : "ghost"} onClick={() => { setRate(value); void applyTransform(semitones, value); }}>{value.toFixed(2)}x</Button>)}</div>
          {rate !== 1 && <p className="text-xs text-yellow">Valores extremos podem reduzir a qualidade do phase vocoder.</p>}
        </section>

        <section className="panel space-y-3 p-5"><h2 className="font-semibold">Espectro</h2><SpectrumCanvas active={playing} />
          <div className="flex flex-wrap gap-4"><Fader label="Playback" value={volume} onChange={(value) => { setVolume(value); engine.setPlaybackVolume(value); }} /><Fader label="Pan" min={-1} max={1} value={pan} onChange={(value) => { setPan(value); engine.setPlaybackPan(value); }} /></div>
        </section>
      </div>

      <section className="panel space-y-4 p-5"><h2 className="font-semibold">Rack de efeitos</h2>
        <div className="flex flex-wrap gap-6">
          <Knob label="HPF Hz" value={project.effects.highPassHz} min={40} max={150} step={1} onChange={(value) => updateEffect("highPassHz", value)} format={(value) => `${Math.round(value)}`} />
          <Knob label="Comp. threshold" value={project.effects.compressor.threshold} min={-40} max={0} onChange={(value) => updateEffect("compressor", { ...project.effects.compressor, threshold: value })} format={(value) => `${value.toFixed(0)} dB`} />
          <Knob label="Comp. ratio" value={project.effects.compressor.ratio} min={1} max={12} onChange={(value) => updateEffect("compressor", { ...project.effects.compressor, ratio: value })} format={(value) => `${value.toFixed(1)}:1`} />
          <Knob label="Reverb mix" value={project.effects.reverb.mix} min={0} max={1} onChange={(value) => updateEffect("reverb", { ...project.effects.reverb, mix: value })} format={(value) => `${Math.round(value * 100)}%`} />
          <Knob label="Delay mix" value={project.effects.delay.mix} min={0} max={1} onChange={(value) => updateEffect("delay", { ...project.effects.delay, mix: value })} format={(value) => `${Math.round(value * 100)}%`} />
          <Knob label="Master" value={project.effects.masterGain} min={0} max={1} onChange={(value) => updateEffect("masterGain", value)} format={(value) => `${Math.round(value * 100)}%`} />
        </div>
        <div className="flex flex-wrap gap-3">{[["Compressor", "compressor"], ["Reverb", "reverb"], ["Delay", "delay"]].map(([label, key]) => <Button key={key} variant={project.effects[key as "compressor"].enabled ? "primary" : "ghost"} onClick={() => { const group = key as "compressor"; updateEffect(group, { ...project.effects[group], enabled: !project.effects[group].enabled } as never); }}>{label}: {project.effects[key as "compressor"].enabled ? "ON" : "OFF"}</Button>)}</div>
        <div className="flex flex-wrap items-center gap-3"><Knob label="Retune" value={project.effects.pitchCorrection.retune} min={0} max={1} onChange={(value) => updateEffect("pitchCorrection", { ...project.effects.pitchCorrection, retune: value })} format={(value) => `${Math.round(value * 100)}%`} />
          <select aria-label="Modo de correção" value={project.effects.pitchCorrection.mode} onChange={(event) => updateEffect("pitchCorrection", { ...project.effects.pitchCorrection, mode: event.target.value as typeof project.effects.pitchCorrection.mode })} className="rounded-lg border border-white/10 bg-background p-3"><option value="off">Correção OFF</option><option value="natural">Natural</option><option value="pop">Pop</option><option value="hard">Hard</option></select>
          <select aria-label="Tom da correção" value={project.effects.pitchCorrection.key} onChange={(event) => updateEffect("pitchCorrection", { ...project.effects.pitchCorrection, key: event.target.value as NoteName })} className="rounded-lg border border-white/10 bg-background p-3">{NOTE_NAMES.map((note) => <option key={note}>{note}</option>)}</select>
          <select aria-label="Escala da correção" value={project.effects.pitchCorrection.scale} onChange={(event) => updateEffect("pitchCorrection", { ...project.effects.pitchCorrection, scale: event.target.value as ScaleType })} className="rounded-lg border border-white/10 bg-background p-3"><option value="chromatic">Chromatic</option><option value="major">Major</option><option value="minor">Minor</option></select>
        </div>
      </section>

      <section className="panel flex flex-wrap items-center gap-4 p-5"><h2 className="font-semibold">Biblioteca de playbacks</h2>
        {tracks.map((item) => <Button key={item.id} variant={item.id === track.id ? "primary" : "ghost"} onClick={() => { void openTrack(item); void persist({ ...project, trackId: item.id, bpm: item.bpm, key: item.key }); }}>{item.name}</Button>)}
      </section>
    </>}
    {busy && <div className="panel p-5 text-center text-cyan">Processando áudio...</div>}
    <p className="text-xs text-text-secondary">Configurações aplicadas: {settings.audio.latencyHint} · {engine.diagnostics().sampleRate || "—"} Hz</p>
  </div>;
}
