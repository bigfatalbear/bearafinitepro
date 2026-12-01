import { useState } from "react";
import { Circle, Download, Play, Trash2 } from "lucide-react";
import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import { loadBlob, deleteBlob } from "../db/database";
import { Button, EmptyState } from "../components/ui";
import { downloadBlob } from "../utils/audio";
import type { RecordingMode } from "../types";

export function RecordingPage() {
  const recordings = useStudio((state) => state.recordings);
  const [mode, setMode] = useState<RecordingMode>("voice");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const toast = useStudio((state) => state.toast);

  const start = async (): Promise<void> => {
    try {
      await engine.resume();
      engine.startRecording(mode);
      setRecording(true);
      setElapsed(0);
      const timer = window.setInterval(() => setElapsed((value) => value + 0.1), 100);
      (window as Window & { __recordTimer?: number }).__recordTimer = timer;
    } catch (error) { toast("error", error instanceof Error ? error.message : "Falha ao iniciar gravação."); }
  };

  const stop = async (): Promise<void> => {
    const timer = (window as Window & { __recordTimer?: number }).__recordTimer;
    if (timer) window.clearInterval(timer);
    setRecording(false);
    try {
      const { blob, duration } = await engine.stopRecording();
      const id = crypto.randomUUID();
      await useStudio.getState().addRecording({ id, name: `Gravação ${new Date().toLocaleString("pt-BR")}`, projectId: useStudio.getState().currentProjectId, mode, duration, score: null, size: blob.size, mimeType: blob.type, createdAt: Date.now(), blobId: id }, blob);
    } catch (error) { toast("error", error instanceof Error ? error.message : "Falha ao finalizar gravação."); }
  };

  const play = async (id: string): Promise<void> => {
    const blob = await loadBlob(id);
    if (!blob) { toast("error", "Gravação não encontrada."); return; }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  };

  const exportWav = async (id: string, name: string): Promise<void> => {
    const blob = await loadBlob(id);
    if (!blob) return;
    try { const wav = await engine.renderRecordingWav(blob); downloadBlob(wav, `${name}.wav`); }
    catch { toast("error", "Não foi possível converter esta gravação para WAV."); }
  };

  const remove = async (id: string): Promise<void> => {
    if (!window.confirm("Excluir esta gravação? Esta ação não pode ser desfeita.")) return;
    await useStudio.getState().removeRecording(id);
    await deleteBlob(id);
  };

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold">Gravação</h1><p className="text-text-secondary">Capture voz, playback ou mix completo e exporte em WAV.</p></header>
    <section className="panel space-y-4 p-6">
      <div className="flex flex-wrap gap-3">{(["voice", "voice-playback", "voice-guide", "full-mix"] as RecordingMode[]).map((item) => <Button key={item} variant={mode === item ? "primary" : "ghost"} onClick={() => setMode(item)}>{item.replaceAll("-", " ")}</Button>)}</div>
      <div className="readout text-4xl text-cyan">{elapsed.toFixed(1)}s</div>
      <div className="flex gap-3">{recording ? <Button variant="danger" onClick={() => void stop()}><Circle size={16} /> Parar e salvar</Button> : <Button onClick={() => void start()}><Circle size={16} /> Iniciar gravação</Button>}</div>
      <p className="text-xs text-text-secondary">O navegador pode escolher o codec disponível (WebM/Opus na maioria dos casos). A conversão para WAV é feita localmente.</p>
    </section>

    <section><h2 className="mb-3 text-lg font-semibold">Minhas gravações</h2>
      {recordings.length === 0 ? <EmptyState title="Nenhuma gravação ainda." action={<Button onClick={() => void start()}>Fazer primeira gravação</Button>} /> :
        <div className="space-y-3">{recordings.map((item) => <div key={item.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div><div className="font-semibold">{item.name}</div><div className="text-xs text-text-secondary">{item.mode} · {item.duration.toFixed(1)}s · {(item.size / 1024).toFixed(0)} KB</div></div>
          <div className="flex gap-2"><Button variant="ghost" onClick={() => void play(item.blobId ?? item.id)}><Play size={16} /> Ouvir</Button><Button variant="ghost" onClick={() => void exportWav(item.blobId ?? item.id, item.name)}><Download size={16} /> WAV</Button><Button variant="danger" onClick={() => void remove(item.id)}><Trash2 size={16} /></Button></div>
        </div>)}</div>}
    </section>
  </div>;
}
