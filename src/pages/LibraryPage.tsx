import { useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { useStudio } from "../store/useStudio";
import { deleteBlob, putItem } from "../db/database";
import { Button, EmptyState } from "../components/ui";
import type { TrackMeta } from "../types";

type Tab = "tracks" | "projects" | "presets" | "profiles";

export function LibraryPage() {
  const [tab, setTab] = useState<Tab>("tracks");
  const tracks = useStudio((state) => state.tracks);
  const projects = useStudio((state) => state.projects);
  const presets = useStudio((state) => state.presets);
  const profiles = useStudio((state) => state.profiles);

  const removeTrack = async (track: TrackMeta): Promise<void> => {
    if (!window.confirm(`Excluir ${track.name}?`)) return;
    if (track.blobId) await deleteBlob(track.blobId);
    await useStudio.getState().removeTrack(track.id);
  };

  const toggleFavorite = (track: TrackMeta): void => {
    const next = { ...track, favorite: !track.favorite };
    void putItem("tracks", next).then(() => useStudio.getState().setTracks(tracks.map((item) => item.id === track.id ? next : item)));
  };

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold">Biblioteca local</h1><p className="text-text-secondary">Tudo permanece neste dispositivo, no IndexedDB.</p></header>
    <div className="flex flex-wrap gap-3">{(["tracks", "projects", "presets", "profiles"] as Tab[]).map((item) => <Button key={item} variant={tab === item ? "primary" : "ghost"} onClick={() => setTab(item)}>{item}</Button>)}</div>

    {tab === "tracks" && (tracks.length ? <div className="space-y-3">{tracks.map((track) => <div key={track.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
      <div><div className="font-semibold">{track.name}</div><div className="text-xs text-text-secondary">{track.duration.toFixed(1)}s · {track.bpm} BPM · {track.key} {track.keyScale} · {(track.size / 1048576).toFixed(1)} MB</div></div>
      <div className="flex gap-2"><Button variant="ghost" onClick={() => toggleFavorite(track)}><Star size={16} fill={track.favorite ? "currentColor" : "none"} /></Button><Button variant="danger" onClick={() => void removeTrack(track)}><Trash2 size={16} /></Button></div>
    </div>)}</div> : <EmptyState title="Nenhum playback importado." />)}

    {tab === "projects" && (projects.length ? <div className="space-y-3">{projects.map((project) => <div key={project.id} className="panel flex items-center justify-between p-4"><div><div className="font-semibold">{project.name}</div><div className="text-xs text-text-secondary">{project.key} · {project.bpm} BPM · {project.transpose >= 0 ? "+" : ""}{project.transpose} semitons</div></div><Button variant="danger" onClick={() => { if (window.confirm("Excluir projeto?")) void useStudio.getState().removeProject(project.id); }}><Trash2 size={16} /></Button></div>)}</div> : <EmptyState title="Nenhum projeto salvo." />)}

    {tab === "presets" && (presets.length ? <div className="space-y-3">{presets.map((preset) => <div key={preset.id} className="panel flex items-center justify-between p-4"><span>{preset.name}</span><Button variant="danger" onClick={() => void import("../db/database").then((db) => db.deleteItem("presets", preset.id)).then(() => useStudio.getState().setPresets(presets.filter((item) => item.id !== preset.id)))}><Trash2 size={16} /></Button></div>)}</div> : <EmptyState title="Nenhum preset personalizado." />)}

    {tab === "profiles" && (profiles.length ? <div className="space-y-3">{profiles.map((profile) => <div key={profile.id} className="panel flex items-center justify-between p-4"><div><div className="font-semibold">{profile.name}</div><div className="text-xs text-text-secondary">{profile.lowestNote}–{profile.highestNote} · confiança {profile.confidence}%</div></div><Button variant="danger" onClick={() => void import("../db/database").then((db) => db.deleteItem("profiles", profile.id)).then(() => useStudio.getState().setProfiles(profiles.filter((item) => item.id !== profile.id)))}><Trash2 size={16} /></Button></div>)}</div> : <EmptyState title="Nenhum perfil vocal calibrado." />)}
  </div>;
}
