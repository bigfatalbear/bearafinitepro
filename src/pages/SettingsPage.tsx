import { useState } from "react";
import { useMicDevices } from "../hooks/useMicDevices";
import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import { clearAllData, storageUsage } from "../db/database";
import { Button, ConfirmDialog, EmptyState, Fader, Knob } from "../components/ui";
import { FACTORY_PRESETS } from "../audio/defaults";
import { noteNameToMidi } from "../audio/dsp/pitch";
import type { AudioSettings, EffectSettings, VocalProfile } from "../types";

export function SettingsPage() {
  const settings = useStudio((state) => state.settings);
  const presets = useStudio((state) => state.presets);
  const profiles = useStudio((state) => state.profiles);
  const toast = useStudio((state) => state.toast);
  const [step, setStep] = useState(0);
  const [low, setLow] = useState("G2");
  const [high, setHigh] = useState("E4");
  const [name, setName] = useState("Minha voz");
  const [confirmReset, setConfirmReset] = useState(false);
  const [usage, setUsage] = useState({ usage: 0, quota: 0 });
  const { devices, requestAccess } = useMicDevices();

  const updateAudio = (patch: Partial<AudioSettings>): void => {
    const audio = { ...settings.audio, ...patch };
    void useStudio.getState().setSettings({ ...settings, audio });
    engine.setAudioSettings(audio);
  };
  const updateEffects = (patch: Partial<EffectSettings>): void => {
    const effects = { ...settings.effects, ...patch };
    void useStudio.getState().setSettings({ ...settings, effects });
    engine.applyEffects(effects);
  };

  const saveProfile = async (): Promise<void> => {
    const span = noteNameToMidi(high) - noteNameToMidi(low);
    const profile: VocalProfile = {
      id: crypto.randomUUID(), name, lowestNote: low, highestNote: high, comfortableLow: low, comfortableHigh: high,
      referenceA: settings.audio.referenceA, sensitivity: 0.5, confidence: Math.max(30, Math.min(96, 50 + span * 3)),
      estimatedCategory: span <= 12 ? "Barítono" : span <= 19 ? "Tenor" : "Soprano", createdAt: Date.now(),
    };
    await useStudio.getState().saveProfile(profile);
    setStep(5);
    toast("success", "Perfil vocal salvo. Esta é uma estimativa editável pelo usuário.");
  };

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold">Configurações</h1><p className="text-text-secondary">Áudio, voz, presets, privacidade e diagnóstico.</p></header>

    <section className="panel space-y-4 p-6"><h2 className="font-semibold">Áudio</h2>
      <div className="flex flex-wrap gap-6">
        <Knob label="Input gain" value={settings.audio.inputGain} min={0} max={4} onChange={(value) => updateAudio({ inputGain: value })} />
        <Knob label="Noise gate dB" value={settings.audio.noiseGateDb} min={-70} max={-10} onChange={(value) => updateAudio({ noiseGateDb: value })} format={(value) => `${Math.round(value)}`} />
        <Knob label="A4 Hz" value={settings.audio.referenceA} min={432} max={446} step={1} onChange={(value) => updateAudio({ referenceA: Math.round(value) })} format={(value) => `${Math.round(value)}`} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-56 flex-1 text-sm"><span className="mb-2 block text-text-secondary">Microfone</span>
          <select aria-label="Microfone" value={settings.audio.inputDeviceId ?? ""} onChange={(event) => updateAudio({ inputDeviceId: event.target.value || null })} className="w-full rounded-lg border border-white/10 bg-background p-3">
            <option value="">Padrão do sistema</option>
            {devices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Microfone ${device.deviceId.slice(0, 6)}`}</option>)}
          </select>
        </label>
        <Button variant="ghost" onClick={() => void requestAccess()}>Permitir microfone / atualizar lista</Button>
      </div>
      <p className="text-xs text-text-secondary">O dispositivo escolhido é usado ao ativar o microfone. Toque em “Permitir microfone” para ver os nomes dos dispositivos.</p>
      <div className="flex flex-wrap gap-3"><Button variant={settings.audio.monitorEnabled ? "primary" : "ghost"} onClick={() => updateAudio({ monitorEnabled: !settings.audio.monitorEnabled })}>Monitor {settings.audio.monitorEnabled ? "ON" : "OFF"}</Button>
        <Button variant="ghost" onClick={() => updateAudio({ latencyHint: settings.audio.latencyHint === "interactive" ? "balanced" : "interactive" })}>Latência: {settings.audio.latencyHint}</Button></div>
      {settings.audio.monitorEnabled && <p className="text-sm text-yellow">⚠ Monitoramento ativo — use fones de ouvido para evitar microfonia.</p>}
      <Fader label="Master" value={settings.effects.masterGain} onChange={(value) => updateEffects({ masterGain: value })} />
    </section>

    <section className="panel space-y-4 p-6"><h2 className="font-semibold">Calibração vocal</h2>
      <p className="text-sm text-text-secondary">Estimativa de extensão vocal — você pode editar todos os valores.</p>
      <div className="flex flex-wrap gap-2">{[0, 1, 2, 3, 4].map((item) => <Button key={item} variant={step === item ? "primary" : "ghost"} onClick={() => setStep(item)}>Etapa {item + 1}</Button>)}</div>
      {step === 0 && <p>Prepare sua voz. Cante em um ambiente silencioso.</p>}
      {step === 1 && <p>Cante sua nota mais grave confortavelmente.</p>}
      {step === 2 && <p>Cante sua nota mais aguda confortavelmente.</p>}
      {step === 3 && <p>Processamento: confira os valores antes de salvar.</p>}
      {step === 4 && <div className="flex flex-wrap gap-3"><input aria-label="Nome do perfil" value={name} onChange={(event) => setName(event.target.value)} className="rounded-lg border border-white/10 bg-background p-3" /><input aria-label="Nota grave" value={low} onChange={(event) => setLow(event.target.value)} className="w-24 rounded-lg border border-white/10 bg-background p-3" /><input aria-label="Nota aguda" value={high} onChange={(event) => setHigh(event.target.value)} className="w-24 rounded-lg border border-white/10 bg-background p-3" /><Button onClick={() => void saveProfile()}>Salvar perfil</Button></div>}
      {step === 5 && <p className="text-good">Perfil salvo:</p>}
      {profiles.length === 0 ? <EmptyState title="Nenhum perfil calibrado." /> : <div className="text-sm">{profiles.map((profile) => <div key={profile.id}>{profile.name}: {profile.lowestNote}–{profile.highestNote} · {profile.estimatedCategory} · {profile.confidence}%</div>)}</div>}
    </section>

    <section className="panel space-y-3 p-6"><h2 className="font-semibold">Presets</h2>
      <div className="flex flex-wrap gap-2">{FACTORY_PRESETS.map((preset) => <Button key={preset.id} variant="ghost" onClick={() => { updateEffects(preset.effects); toast("info", `Preset ${preset.name} aplicado.`); }}>{preset.name}</Button>)}</div>
      <div className="flex flex-wrap gap-2">{presets.map((preset) => <Button key={preset.id} variant="ghost" onClick={() => updateEffects(preset.effects)}>{preset.name}</Button>)}</div>
      <Button variant="ghost" onClick={() => void useStudio.getState().savePreset({ id: crypto.randomUUID(), name: `Custom ${presets.length + 1}`, builtIn: false, effects: settings.effects, createdAt: Date.now() })}>Salvar preset atual</Button>
    </section>

    <section className="panel space-y-3 p-6"><h2 className="font-semibold">Privacidade e armazenamento</h2>
      <p className="text-sm text-text-secondary">Microfone somente quando autorizado. Áudio processado localmente. Nenhum arquivo é enviado automaticamente. Você pode apagar todos os dados.</p>
      <Button variant="ghost" onClick={() => void storageUsage().then(setUsage)}>Atualizar uso</Button>
      <p className="readout text-sm">{(usage.usage / 1048576).toFixed(1)} MB usados de {(usage.quota / 1048576).toFixed(0)} MB</p>
      <Button variant="danger" onClick={() => setConfirmReset(true)}>Apagar todos os dados</Button>
    </section>

    <section className="panel space-y-3 p-6"><h2 className="font-semibold">Interface</h2>
      <div className="flex flex-wrap gap-3">
        <Button variant={settings.expertMode ? "primary" : "ghost"} onClick={() => void useStudio.getState().setSettings({ ...settings, expertMode: !settings.expertMode })}>Modo {settings.expertMode ? "Profissional" : "Simples"}</Button>
        <Button variant={settings.reducedMotion ? "primary" : "ghost"} onClick={() => void useStudio.getState().setSettings({ ...settings, reducedMotion: !settings.reducedMotion })}>Movimento reduzido</Button>
        <Button variant={settings.largeControls ? "primary" : "ghost"} onClick={() => void useStudio.getState().setSettings({ ...settings, largeControls: !settings.largeControls })}>Controles grandes</Button>
      </div>
    </section>

    {confirmReset && <ConfirmDialog message="Isso apagará projetos, gravações, presets e histórico. Deseja continuar?" onCancel={() => setConfirmReset(false)} onConfirm={() => { void clearAllData().then(() => { setConfirmReset(false); toast("success", "Todos os dados locais foram apagados."); }); }} />}
  </div>;
}
