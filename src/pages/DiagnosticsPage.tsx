import { useState } from "react";
import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import { Button, CheckMark, MetricCard, StatusIndicator } from "../components/ui";

export function DiagnosticsPage() {
  const offline = useStudio((state) => state.offline);
  const [info, setInfo] = useState(() => engine.diagnostics());
  const [micTest, setMicTest] = useState<boolean | null>(null);
  const [idbTest, setIdbTest] = useState<boolean | null>(null);

  const refresh = (): void => setInfo(engine.diagnostics());
  const testMic = async (): Promise<void> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicTest(true);
    } catch { setMicTest(false); }
  };
  const testIdb = async (): Promise<void> => {
    try { const { openDatabase } = await import("../db/database"); await openDatabase(); setIdbTest(true); }
    catch { setIdbTest(false); }
  };

  const latency = info.baseLatency * 1000;
  const latencyLevel = latency === 0 ? "warning" as const : latency < 20 ? "ok" as const : latency < 45 ? "warning" as const : "error" as const;

  return <div className="space-y-6">
    <header className="flex items-center justify-between"><div><h1 className="text-3xl font-bold">Diagnóstico do sistema</h1><p className="text-text-secondary">Recursos reais detectados neste navegador.</p></div><Button variant="ghost" onClick={refresh}>Atualizar</Button></header>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <MetricCard label="AudioContext" value={info.contextState} /><MetricCard label="Sample rate" value={info.sampleRate ? `${(info.sampleRate / 1000).toFixed(1)} kHz` : "—"} />
      <MetricCard label="Latência base" value={info.baseLatency ? `${latency.toFixed(1)} ms` : "—"} color={latencyLevel === "ok" ? "text-good" : latencyLevel === "warning" ? "text-yellow" : "text-red"} />
      <MetricCard label="Buffer" value={info.bufferSize} />
    </div>
    <section className="panel p-6"><h2 className="mb-3 font-semibold">Status</h2>
      <div className="flex flex-wrap gap-6">
        <StatusIndicator label="Áudio" level={info.contextState === "running" ? "ok" : "warning"} />
        <StatusIndicator label="AudioWorklet" level={info.audioWorklet ? "ok" : "error"} />
        <StatusIndicator label="PWA" level={"serviceWorker" in navigator ? "ok" : "error"} />
        <StatusIndicator label={offline ? "Offline" : "Online"} level={offline ? "warning" : "ok"} />
        <StatusIndicator label="IndexedDB" level={idbTest === false ? "error" : idbTest === true ? "ok" : "warning"} />
      </div>
      <p className="mt-4 text-xs text-text-secondary">Navegador: {navigator.userAgent}</p>
      <p className="text-xs text-text-secondary">Threads lógicas: {navigator.hardwareConcurrency ?? "—"} · Memória: {(navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? "—"} GB</p>
    </section>
    <section className="panel space-y-3 p-6"><h2 className="font-semibold">Testes locais</h2>
      <div className="flex flex-wrap items-center gap-3"><Button onClick={() => void testMic()}>Testar microfone</Button><CheckMark ok={micTest === true} />{micTest === false && <span className="text-sm text-red">Permissão negada ou dispositivo ausente.</span>}</div>
      <div className="flex flex-wrap items-center gap-3"><Button variant="ghost" onClick={() => void testIdb()}>Testar IndexedDB</Button><CheckMark ok={idbTest === true} /></div>
      <div className="flex flex-wrap items-center gap-3"><Button variant="ghost" onClick={() => void navigator.serviceWorker?.ready.then(() => undefined)}>Verificar service worker</Button><CheckMark ok={"serviceWorker" in navigator} /></div>
    </section>
    <section className="panel p-6"><h2 className="mb-2 font-semibold">Limitações reais</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
        <li>Latência depende do dispositivo e do navegador; valores exibidos são medidos, não garantidos.</li>
        <li>M4A depende do codec fornecido pelo navegador; formatos não suportados são recusados com aviso.</li>
        <li>Pitch correction e pitch shift usam processamento local; qualidade varia com o material de áudio.</li>
        <li>Seleção de dispositivo de saída depende de suporte do navegador (Chrome/Edge).</li>
      </ul>
    </section>
  </div>;
}
