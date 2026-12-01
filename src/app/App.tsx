import { useEffect, useState } from "react";
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Activity, AudioLines, BarChart3, Gauge, Library, Mic, Settings as SettingsIcon, Play, Pause, Square, Repeat, WifiOff } from "lucide-react";
import { registerSW } from "virtual:pwa-register";
import { engine } from "../audio/engine";
import { liveMeter, useStudio } from "../store/useStudio";
import { Button, StatusIndicator, Toasts } from "../components/ui";
import { DashboardPage } from "../pages/DashboardPage";
import { TunerPage } from "../pages/TunerPage";
import { PlaybackPage } from "../pages/PlaybackPage";
import { TrainingPage } from "../pages/TrainingPage";
import { RecordingPage } from "../pages/RecordingPage";
import { LibraryPage } from "../pages/LibraryPage";
import { ReportsPage } from "../pages/ReportsPage";
import { SettingsPage } from "../pages/SettingsPage";
import { DiagnosticsPage } from "../pages/DiagnosticsPage";

const NAV = [
  { to: "/", label: "Dashboard", icon: Activity },
  { to: "/tuner", label: "Afinador", icon: Gauge },
  { to: "/playback", label: "Playback", icon: AudioLines },
  { to: "/training", label: "Treino", icon: Mic },
  { to: "/recording", label: "Gravar", icon: Mic },
  { to: "/library", label: "Biblioteca", icon: Library },
  { to: "/reports", label: "Relatórios", icon: BarChart3 },
  { to: "/settings", label: "Config", icon: SettingsIcon },
  { to: "/diagnostics", label: "Diagnóstico", icon: Activity },
];

function Transport() {
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [meter, setMeter] = useState(liveMeter.current);
  useEffect(() => {
    const timer = window.setInterval(() => { setPosition(engine.currentTime); setPlaying(engine.isPlaying); setMeter(liveMeter.current); }, 120);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = (value: number): string => `${Math.floor(value / 60).toString().padStart(2, "0")}:${(value % 60).toFixed(1).padStart(4, "0")}`;
  return <footer className="flex flex-wrap items-center gap-4 border-t border-white/10 bg-surface px-4 py-3">
    <div className="flex gap-2"><Button variant="ghost" title="Play/Pause (Space)" onClick={() => { if (playing) engine.pause(); else engine.play(); }}>{playing ? <Pause size={16} /> : <Play size={16} />}</Button>
      <Button variant="ghost" title="Parar" onClick={() => engine.stop()}><Square size={16} /></Button>
      <Button variant="ghost" title="Loop (L)" onClick={() => engine.setLoop(0, engine.trackDuration, !engine.isPlaying)}><Repeat size={16} /></Button></div>
    <span className="readout text-cyan">{seconds(position)} / {seconds(engine.trackDuration)}</span>
    <div className="ml-auto flex items-center gap-4"><span className="label">PICO</span><div className="h-2 w-32 overflow-hidden rounded bg-black/40"><div className="h-full bg-gradient-to-r from-good via-yellow to-red" style={{ width: `${Math.max(0, Math.min(100, meter.peak * 100))}%` }} /></div>
      <span className="readout text-xs">{meter.clipping > 0 ? `CLIPPING ${meter.clipping}` : meter.lufs.toFixed(1)}</span></div>
  </footer>;
}

function Shell() {
  const navigate = useNavigate();
  const location = useLocation();
  const settings = useStudio((state) => state.settings);
  const offline = useStudio((state) => state.offline);
  const [update, setUpdate] = useState(false);
  const [showIntro, setShowIntro] = useState(!settings.onboardingDone);

  useEffect(() => { void useStudio.getState().hydrate(); }, []);
  useEffect(() => {
    const on = () => useStudio.getState().setOffline(false);
    const off = () => useStudio.getState().setOffline(true);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => {
    const updateSW = registerSW({ onNeedRefresh: () => setUpdate(true), onOfflineReady: () => useStudio.getState().toast("success", "Aplicativo pronto para uso offline.") });
    (window as Window & { __updateSW?: () => void }).__updateSW = updateSW;
  }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
      if (event.code === "Space") { event.preventDefault(); if (engine.isPlaying) engine.pause(); else engine.play(); }
      if (event.key.toLowerCase() === "t") navigate("/tuner");
      if (event.key.toLowerCase() === "r") navigate("/recording");
      if (event.key.toLowerCase() === "m") { const next = !useStudio.getState().settings.audio.monitorEnabled; void useStudio.getState().setSettings({ ...useStudio.getState().settings, audio: { ...useStudio.getState().settings.audio, monitorEnabled: next } }); engine.setMonitor(next); }
      if (event.key.toLowerCase() === "l") engine.setLoop(0, engine.trackDuration, !engine.isPlaying);
      if (event.key.toLowerCase() === "g") engine.makeGhostTone(60, 0.5);
      if (event.key.toLowerCase() === "p") {
        const current = useStudio.getState().settings;
        const correction = { ...current.effects.pitchCorrection, enabled: !current.effects.pitchCorrection.enabled };
        const effects = { ...current.effects, pitchCorrection: correction };
        void useStudio.getState().setSettings({ ...current, effects });
        engine.applyEffects(effects);
      }
      if (event.key === "Escape") setShowIntro(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);

  return <div className="flex h-full flex-col bg-background">
    <header className="flex items-center gap-4 border-b border-white/10 px-4 py-3">
      <button type="button" onClick={() => navigate("/")} className="text-lg font-bold tracking-tight text-cyan">BEARAFINITE <span className="text-white">PRO</span></button>
      <span className="hidden text-xs text-text-secondary md:inline">Estúdio vocal offline</span>
      <div className="ml-auto flex flex-wrap items-center gap-4"><StatusIndicator label="AUDIO" level="ok" /><StatusIndicator label="MIC" level={liveMeter.current.peak > 0 ? "ok" : "warning"} /><StatusIndicator label={offline ? "OFFLINE" : "ONLINE"} level={offline ? "warning" : "ok"} /><StatusIndicator label="DSP" level="ok" /><StatusIndicator label="PWA" level={"serviceWorker" in navigator ? "ok" : "error"} /></div>
    </header>
    <div className="flex min-h-0 flex-1">
      <nav className={`hidden w-48 shrink-0 border-r border-white/10 p-3 lg:block ${settings.largeControls ? "text-lg" : ""}`}>
        {NAV.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-cyan/15 text-cyan" : "text-text-secondary hover:bg-white/5"}`}><Icon size={16} /> {label}</NavLink>)}
      </nav>
      <main className={`min-w-0 flex-1 overflow-auto p-4 md:p-6 ${settings.reducedMotion ? "" : ""}`}>
        <Routes>
          <Route path="/" element={<DashboardPage />} /><Route path="/tuner" element={<TunerPage />} /><Route path="/playback" element={<PlaybackPage />} />
          <Route path="/training" element={<TrainingPage />} /><Route path="/recording" element={<RecordingPage />} /><Route path="/library" element={<LibraryPage />} />
          <Route path="/reports" element={<ReportsPage />} /><Route path="/settings" element={<SettingsPage />} /><Route path="/diagnostics" element={<DiagnosticsPage />} />
        </Routes>
      </main>
    </div>
    <nav className="flex shrink-0 gap-1 overflow-x-auto border-t border-white/10 bg-surface p-2 lg:hidden">
      {NAV.slice(0, 6).map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex min-w-16 flex-1 flex-col items-center gap-1 rounded-lg px-2 py-2 text-[10px] ${isActive ? "bg-cyan/15 text-cyan" : "text-text-secondary"}`}><Icon size={18} />{label}</NavLink>)}
    </nav>
    <Transport />
    <Toasts />
    {update && <div className="fixed bottom-28 right-4 z-50 flex items-center gap-3 rounded-lg border border-cyan/50 bg-surface px-4 py-3 text-sm"><span>NOVA VERSÃO DISPONÍVEL</span><Button onClick={() => (window as Window & { __updateSW?: () => void }).__updateSW?.()}>Atualizar agora</Button><Button variant="ghost" onClick={() => setUpdate(false)}>Depois</Button></div>}
    {showIntro && <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
      <div className="panel w-full max-w-lg space-y-4 p-6"><p className="label">Primeiro acesso</p><h2 className="text-2xl font-bold">Bem-vindo ao Bearafinite Pro</h2><p className="text-text-secondary">Seu estúdio vocal pessoal. 1. Conheça a interface · 2. Configure o áudio · 3. Calibre sua voz · 4. Faça o primeiro exercício.</p>
        <p className="text-xs text-text-secondary">Você pode alterar tudo depois em Configurações.</p>
        <div className="flex gap-3"><Button onClick={() => { setShowIntro(false); void useStudio.getState().setSettings({ ...settings, onboardingDone: true }); navigate("/tuner"); }}>Começar</Button><Button variant="ghost" onClick={() => { setShowIntro(false); void useStudio.getState().setSettings({ ...settings, onboardingDone: true }); }}>Pular configuração</Button></div>
      </div>
    </div>}
    {offline && <WifiOff className="hidden" />}
    <span className="hidden">{location.pathname}</span>
  </div>;
}

export function App() {
  return <HashRouter><Shell /></HashRouter>;
}
