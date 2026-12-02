import { useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { useMicDevices } from "../hooks/useMicDevices";
import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import { Button, MetricCard, StatusIndicator } from "../components/ui";

function centsColor(cents: number): string {
  const value = Math.abs(cents);
  return value <= 15 ? "text-good" : value <= 40 ? "text-yellow" : "text-red";
}

export function TunerPage() {
  const pitch = useStudio((state) => state.pitch);
  const meter = useStudio((state) => state.meter);
  const settings = useStudio((state) => state.settings);
  const toast = useStudio((state) => state.toast);
  const [micOn, setMicOn] = useState(false);
  const { devices, requestAccess } = useMicDevices();

  const selectDevice = (id: string): void => {
    const audio = { ...settings.audio, inputDeviceId: id || null };
    void useStudio.getState().setSettings({ ...settings, audio });
    engine.setAudioSettings(audio);
  };

  const toggleMic = async (): Promise<void> => {
    try {
      if (micOn) { engine.disableMicrophone(); setMicOn(false); }
      else { await engine.enableMicrophone(settings.audio.inputDeviceId); setMicOn(true); toast("success", "Microfone ativado."); }
    } catch (error) {
      toast("error", `Não foi possível acessar o microfone: ${error instanceof Error ? error.message : "permissão negada"}`);
    }
  };

  const cents = pitch?.cents ?? 0;
  const position = Math.max(-50, Math.min(50, cents));

  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold">Afinador</h1><p className="text-text-secondary">Pitch em tempo real com detecção YIN no AudioWorklet.</p></div>
      <Button variant={micOn ? "danger" : "primary"} onClick={toggleMic}>{micOn ? <><MicOff size={16} /> Desativar microfone</> : <><Mic size={16} /> Ativar microfone</>}</Button></header>

    {!micOn && <div className="panel p-5 text-sm text-text-secondary">O microfone é solicitado apenas quando você clica em <strong className="text-white">Ativar microfone</strong>. Use fones de ouvido se ativar o monitoramento.</div>}

    <section className="panel grid gap-6 p-6 md:grid-cols-[1fr_auto]">
      <div className="text-center"><div className="label">Nota atual</div><div className="readout text-7xl font-bold text-cyan">{pitch && pitch.clarity > 0.3 ? `${pitch.note}${pitch.octave}` : "—"}</div>
        <div className={`readout mt-2 text-2xl ${centsColor(cents)}`}>{cents > 0 ? "+" : ""}{Math.round(cents)} cents</div>
        <div className="relative mx-auto mt-8 h-3 w-full max-w-xl rounded-full bg-gradient-to-r from-red via-yellow to-good">
          <div className="absolute -top-2 h-7 w-1 rounded bg-white shadow-[0_0_10px_#fff]" style={{ left: `${((position + 50) / 100) * 100}%` }} />
        </div>
        <div className="mt-2 flex justify-between px-1 text-xs text-text-secondary"><span>-50c</span><span>0</span><span>+50c</span></div>
      </div>
      <div className="flex flex-col gap-3">
        <StatusIndicator label={micOn ? "Microfone ativo" : "Microfone desligado"} level={micOn ? "ok" : "warning"} />
        <StatusIndicator label={pitch && pitch.clarity > 0.3 ? "Voz detectada" : "Aguardando voz"} level={pitch && pitch.clarity > 0.3 ? "ok" : "warning"} />
        <StatusIndicator label={meter.clipping > 0 ? "Clipping detectado" : "Sem clipping"} level={meter.clipping > 0 ? "error" : "ok"} />
      </div>
    </section>

    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <MetricCard label="Frequência" value={pitch && pitch.frequency > 0 ? `${pitch.frequency.toFixed(2)} Hz` : "—"} />
      <MetricCard label="Confiança" value={`${Math.round((pitch?.confidence ?? 0) * 100)}%`} />
      <MetricCard label="RMS" value={`${(20 * Math.log10(Math.max(1e-6, meter.rms))).toFixed(1)} dB`} />
      <MetricCard label="Pico" value={`${(20 * Math.log10(Math.max(1e-6, meter.peak))).toFixed(1)} dB`} color={meter.clipping > 0 ? "text-red" : "text-white"} />
    </div>

    <section className="panel space-y-3 p-5"><h2 className="font-semibold">Dispositivo de entrada</h2>
      <select aria-label="Dispositivo de entrada" value={settings.audio.inputDeviceId ?? ""} onChange={(event) => selectDevice(event.target.value)} className="w-full rounded-lg border border-white/10 bg-background p-3">
        <option value="">Padrão do sistema</option>
        {devices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Microfone ${device.deviceId.slice(0, 6)}`}</option>)}
      </select>
      <Button variant="ghost" onClick={() => void requestAccess()}>Permitir microfone / atualizar lista</Button>
    </section>
  </div>;
}
