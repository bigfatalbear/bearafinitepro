import { useNavigate } from "react-router-dom";
import { AudioLines, Gauge, Mic, Music2, PlayCircle, SlidersHorizontal } from "lucide-react";
import { useStudio } from "../store/useStudio";
import { Button, EmptyState, MetricCard, StatusIndicator } from "../components/ui";
import { importAudioFile } from "../utils/audio";

export function DashboardPage() {
  const navigate = useNavigate();
  const pitch = useStudio((state) => state.pitch);
  const analysis = useStudio((state) => state.analysis);
  const tracks = useStudio((state) => state.tracks);
  const latest = analysis[0];

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold">Bearafinite Pro</h1><p className="text-text-secondary">Sua central vocal — estúdio local, offline e privado.</p></header>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <MetricCard label="Afinação" value={latest ? `${latest.score.tuning}%` : "—"} color="text-good" />
      <MetricCard label="Nota" value={pitch && pitch.clarity > 0.3 ? `${pitch.note}${pitch.octave}` : "—"} sub={pitch?.frequency ? `${pitch.frequency.toFixed(2)} Hz` : undefined} color="text-cyan" />
      <MetricCard label="Desvio" value={pitch ? `${pitch.cents > 0 ? "+" : ""}${Math.round(pitch.cents)}c` : "—"} />
      <MetricCard label="BPM" value={tracks[0]?.bpm ? String(tracks[0].bpm) : "—"} sub={tracks[0]?.key ? `Tom ${tracks[0].key} ${tracks[0].keyScale}` : undefined} />
    </div>

    <section className="panel p-6"><div className="label mb-4">Ações rápidas</div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => navigate("/training")}><Music2 size={16} /> Novo treino</Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-cyan/40 bg-cyan/15 px-4 py-2 text-sm font-semibold text-cyan"><PlayCircle size={16} /> Importar playback
          <input type="file" accept="audio/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importAudioFile(file).then(() => navigate("/playback")); }} /></label>
        <Button variant="ghost" onClick={() => navigate("/tuner")}><Gauge size={16} /> Afinador</Button>
        <Button variant="ghost" onClick={() => navigate("/recording")}><Mic size={16} /> Gravar</Button>
        <Button variant="ghost" onClick={() => navigate("/settings")}><SlidersHorizontal size={16} /> Calibrar voz</Button>
      </div>
    </section>

    <section className="panel p-6"><div className="label mb-3">Status do sistema</div>
      <div className="flex flex-wrap gap-6"><StatusIndicator label="Áudio" level="ok" /><StatusIndicator label="PWA" level="ok" /><StatusIndicator label={useStudio.getState().offline ? "Offline" : "Online"} level={useStudio.getState().offline ? "warning" : "ok"} /></div>
    </section>

    <section><h2 className="mb-3 text-lg font-semibold">Último relatório</h2>
      {latest ? <div className="panel grid grid-cols-2 gap-4 p-6 md:grid-cols-4">
        <MetricCard label="Score" value={`${latest.score.score}%`} color="text-good" /><MetricCard label="Estabilidade" value={`${latest.score.stability}%`} />
        <MetricCard label="Cobertura" value={`${latest.score.coverage}%`} /><MetricCard label="Tendência" value={`${latest.score.trendCents > 0 ? "+" : ""}${latest.score.trendCents}c`} />
      </div> : <EmptyState title="Faça seu primeiro treino para acompanhar sua evolução." action={<Button onClick={() => navigate("/training")}>Começar treino</Button>} />}
    </section>
    <p className="flex items-center gap-2 text-xs text-text-secondary"><AudioLines size={14} /> Seus arquivos de áudio são processados localmente neste dispositivo.</p>
  </div>;
}
