import { create } from "zustand";
import type {
  AnalysisResult, AppSettings, PitchData, Preset, Project, Recording, ToastKind, ToastMessage,
  TrackMeta, TrainingSession, VocalProfile,
} from "../types";
import { DEFAULT_SETTINGS } from "../audio/defaults";
import { getAllItems, getItem, putItem, saveBlob } from "../db/database";

export const livePitch: { current: PitchData | null } = { current: null };
export const liveMeter: { current: { peak: number; rms: number; lufs: number; clipping: number } } = {
  current: { peak: 0, rms: 0, lufs: -60, clipping: 0 },
};

interface StudioState {
  settings: AppSettings;
  tracks: TrackMeta[];
  projects: Project[];
  recordings: Recording[];
  presets: Preset[];
  profiles: VocalProfile[];
  sessions: TrainingSession[];
  analysis: AnalysisResult[];
  currentProjectId: string | null;
  currentTrackId: string | null;
  pitch: PitchData | null;
  meter: { peak: number; rms: number; lufs: number; clipping: number };
  toasts: ToastMessage[];
  offline: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSettings: (settings: AppSettings) => Promise<void>;
  setTracks: (tracks: TrackMeta[]) => void;
  addTrack: (track: TrackMeta, blob: Blob) => Promise<void>;
  removeTrack: (id: string) => Promise<void>;
  setProjects: (projects: Project[]) => void;
  saveProject: (project: Project) => Promise<void>;
  removeProject: (id: string) => Promise<void>;
  setCurrentProject: (id: string | null) => void;
  setCurrentTrack: (id: string | null) => void;
  setRecordings: (recordings: Recording[]) => void;
  addRecording: (recording: Recording, blob: Blob) => Promise<void>;
  removeRecording: (id: string) => Promise<void>;
  setPresets: (presets: Preset[]) => void;
  savePreset: (preset: Preset) => Promise<void>;
  setProfiles: (profiles: VocalProfile[]) => void;
  saveProfile: (profile: VocalProfile) => Promise<void>;
  addSession: (session: TrainingSession) => Promise<void>;
  addAnalysis: (analysis: AnalysisResult) => Promise<void>;
  setPitch: (pitch: PitchData) => void;
  setMeter: (meter: { peak: number; rms: number; lufs: number; clipping: number }) => void;
  toast: (kind: ToastKind, text: string) => void;
  dismissToast: (id: string) => void;
  setOffline: (offline: boolean) => void;
}

let lastPitchUpdate = 0;
let lastMeterUpdate = 0;

export const useStudio = create<StudioState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  tracks: [],
  projects: [],
  recordings: [],
  presets: [],
  profiles: [],
  sessions: [],
  analysis: [],
  currentProjectId: null,
  currentTrackId: null,
  pitch: null,
  meter: { peak: 0, rms: 0, lufs: -60, clipping: 0 },
  toasts: [],
  offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
  hydrated: false,

  hydrate: async () => {
    try {
      const [settings, tracks, projects, recordings, presets, profiles, sessions, analysis] = await Promise.all([
        getItem("settings", "default"),
        getAllItems("tracks"),
        getAllItems("projects"),
        getAllItems("recordings"),
        getAllItems("presets"),
        getAllItems("profiles"),
        getAllItems("sessions"),
        getAllItems("analysis"),
      ]);
      set({
        settings: settings ? { ...DEFAULT_SETTINGS, ...settings } : DEFAULT_SETTINGS,
        tracks: tracks.sort((a, b) => b.createdAt - a.createdAt),
        projects: projects.sort((a, b) => b.updatedAt - a.updatedAt),
        recordings: recordings.sort((a, b) => b.createdAt - a.createdAt),
        presets: presets.length ? presets : [],
        profiles,
        sessions,
        analysis,
        hydrated: true,
      });
    } catch (error) {
      set({ hydrated: true });
      get().toast("error", `Não foi possível carregar dados locais: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    }
  },

  setSettings: async (settings) => {
    set({ settings });
    try { await putItem("settings", { ...settings, id: "default" }); } catch { get().toast("error", "Não foi possível salvar as configurações."); }
  },

  setTracks: (tracks) => set({ tracks }),
  addTrack: async (track, blob) => {
    if (track.blobId) await saveBlob(track.blobId, blob);
    await putItem("tracks", track);
    set({ tracks: [track, ...get().tracks], currentTrackId: track.id });
    get().toast("success", "Playback importado e salvo neste dispositivo.");
  },
  removeTrack: async (id) => {
    const track = get().tracks.find((item) => item.id === id);
    if (track?.blobId) await import("../db/database").then((module) => module.deleteBlob(track.blobId!));
    await import("../db/database").then((module) => module.deleteItem("tracks", id));
    set({ tracks: get().tracks.filter((item) => item.id !== id), currentTrackId: get().currentTrackId === id ? null : get().currentTrackId });
  },

  setProjects: (projects) => set({ projects }),
  saveProject: async (project) => {
    await putItem("projects", project);
    const projects = [project, ...get().projects.filter((item) => item.id !== project.id)].sort((a, b) => b.updatedAt - a.updatedAt);
    set({ projects, currentProjectId: project.id });
  },
  removeProject: async (id) => {
    await import("../db/database").then((module) => module.deleteItem("projects", id));
    set({ projects: get().projects.filter((item) => item.id !== id), currentProjectId: get().currentProjectId === id ? null : get().currentProjectId });
  },
  setCurrentProject: (id) => set({ currentProjectId: id }),
  setCurrentTrack: (id) => set({ currentTrackId: id }),

  setRecordings: (recordings) => set({ recordings }),
  addRecording: async (recording, blob) => {
    if (recording.blobId) await saveBlob(recording.blobId, blob);
    await putItem("recordings", recording);
    set({ recordings: [recording, ...get().recordings] });
    get().toast("success", "Gravação concluída e salva neste dispositivo.");
  },
  removeRecording: async (id) => {
    const recording = get().recordings.find((item) => item.id === id);
    if (recording?.blobId) await import("../db/database").then((module) => module.deleteBlob(recording.blobId!));
    await import("../db/database").then((module) => module.deleteItem("recordings", id));
    set({ recordings: get().recordings.filter((item) => item.id !== id) });
  },

  setPresets: (presets) => set({ presets }),
  savePreset: async (preset) => {
    await putItem("presets", preset);
    const others = get().presets.filter((item) => item.id !== preset.id);
    set({ presets: [preset, ...others] });
  },
  setProfiles: (profiles) => set({ profiles }),
  saveProfile: async (profile) => {
    await putItem("profiles", profile);
    const others = get().profiles.filter((item) => item.id !== profile.id);
    set({ profiles: [profile, ...others] });
  },
  addSession: async (session) => { await putItem("sessions", session); set({ sessions: [session, ...get().sessions] }); },
  addAnalysis: async (analysis) => { await putItem("analysis", analysis); set({ analysis: [analysis, ...get().analysis] }); },

  setPitch: (pitch) => {
    livePitch.current = pitch;
    const now = performance.now();
    if (now - lastPitchUpdate < 100) return;
    lastPitchUpdate = now;
    set({ pitch });
  },
  setMeter: (meter) => {
    liveMeter.current = meter;
    const now = performance.now();
    if (now - lastMeterUpdate < 100) return;
    lastMeterUpdate = now;
    set({ meter });
  },
  toast: (kind, text) => {
    const id = crypto.randomUUID();
    set({ toasts: [...get().toasts, { id, kind, text }] });
    setTimeout(() => get().dismissToast(id), 4200);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((item) => item.id !== id) }),
  setOffline: (offline) => set({ offline }),
}));
