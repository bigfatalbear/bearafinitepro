import { engine } from "../audio/engine";
import { useStudio } from "../store/useStudio";
import type { TrackMeta } from "../types";

export function isSupportedAudio(file: File): boolean {
  const supported = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/mp4", "audio/x-m4a", ""];
  return supported.includes(file.type);
}

export async function importAudioFile(file: File): Promise<TrackMeta | null> {
  const studio = useStudio.getState();
  if (!isSupportedAudio(file)) {
    studio.toast("error", `Formato não suportado ou codec indisponível: ${file.type || "desconhecido"}.`);
    return null;
  }
  const blobId = crypto.randomUUID();
  studio.toast("info", "Decodificando e analisando o áudio localmente...");
  try {
    const { meta } = await engine.loadTrack(file, file.name.replace(/\.[^.]+$/, ""));
    meta.blobId = blobId;
    await studio.addTrack(meta, file);
    engine.setBpm(meta.bpm);
    return meta;
  } catch (error) {
    studio.toast("error", `Não foi possível decodificar o arquivo: ${error instanceof Error ? error.message : "codec não suportado"}`);
    return null;
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
