import { Download } from "lucide-react";
import { useStudio } from "../store/useStudio";
import { Button, EmptyState, MetricCard } from "../components/ui";
import { downloadBlob } from "../utils/audio";

export function ReportsPage() {
  const analysis = useStudio((state) => state.analysis);
  const latest = analysis[0];
  if (!latest) return <div><h1 className="mb-6 text-3xl font-bold">Relatórios</h1><EmptyState title="Faça seu primeiro treino para começar a acompanhar sua evolução." /></div>;

  const exportJson = (): void => downloadBlob(new Blob([JSON.stringify(latest, null, 2)], { type: "application/json" }), `relatorio-${latest.id}.json`);
  const exportCsv = (): void => {
    const rows = ["timestamp,note,frequency,target,cents,confidence,duration"];
    for (const point of latest.points) {
      rows.push(`${point.t},${Math.round(point.midi)},${point.cents},${point.cents},${point.confidence},${point.duration}`);
    }
    downloadBlob(new Blob([rows.join("\n")], { type: "text/csv" }), `relatorio-${latest.id}.csv`);
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold">Relatório vocal</h1><p className="text-sm text-text-secondary">{new Date(latest.createdAt).toLocaleString("pt-BR")}</p></div>
      <div className="flex gap-3"><Button variant="ghost" onClick={exportJson}><Download size={16} /> JSON</Button><Button variant="ghost" onClick={exportCsv}><Download size={16} /> CSV</Button></div></header>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <MetricCard label="Score" value={`${latest.score.score}%`} color="text-good" /><MetricCard label="Afinação" value={`${latest.score.tuning}%`} />
      <MetricCard label="Estabilidade" value={`${latest.score.stability}%`} /><MetricCard label="Cobertura" value={`${latest.score.coverage}%`} />
    </div>
    <section className="panel grid gap-4 p-6 md:grid-cols-3">
      <MetricCard label="Melhor nota" value={latest.score.bestNote ?? "—"} color="text-good" />
      <MetricCard label="Nota crítica" value={latest.score.criticalNote ?? "—"} color="text-red" />
      <MetricCard label="Tendência" value={`${latest.score.trendCents > 0 ? "+" : ""}${latest.score.trendCents}c`} />
    </section>
    <section className="panel p-6"><h2 className="mb-4 font-semibold">Evolução do score</h2>
      <div className="flex h-40 items-end gap-2">{analysis.slice(0, 20).reverse().map((item) => <div key={item.id} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t bg-cyan/70" style={{ height: `${Math.max(4, item.score.score)}%` }} title={`${item.score.score}%`} /><span className="readout text-[10px] text-text-secondary">{item.score.score}</span></div>)}</div>
    </section>
    <section className="panel p-6"><h2 className="mb-3 font-semibold">Detalhes</h2>
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <p>Tempo cantando: <strong>{latest.score.validSeconds}s</strong></p><p>Tempo afinado: <strong>{latest.score.inTuneSeconds}s</strong></p>
        <p>Tempo fora do tom: <strong>{latest.score.outOfTuneSeconds}s</strong></p><p>Correções: <strong>{latest.score.corrections}</strong></p>
        <p>Maior desvio: <strong>{latest.score.maxDeviation}c</strong></p><p>Menor desvio: <strong>{latest.score.minDeviation}c</strong></p>
        <p>Amostras: <strong>{latest.score.samples}</strong></p><p>Pontos: <strong>{latest.points.length}</strong></p>
      </div>
      <p className="mt-4 text-sm text-text-secondary">Tendência detectada: você tende a cantar <strong className="text-cyan">{latest.score.trendCents > 0 ? "+" : ""}{latest.score.trendCents} cents</strong> em relação à nota alvo. Use o Ghost Synth como referência.</p>
    </section>
  </div>;
}
