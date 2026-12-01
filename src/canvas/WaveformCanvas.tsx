import { useEffect, useRef } from "react";

interface Props {
  peaks: number[];
  position: number;
  duration: number;
  loopStart: number;
  loopEnd: number;
  onSeek?: (seconds: number) => void;
  onMarker?: (which: "start" | "end", seconds: number) => void;
}

export function WaveformCanvas({ peaks, position, duration, loopStart, loopEnd, onSeek, onMarker }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const values = useRef({ peaks, position, duration, loopStart, loopEnd });
  values.current = { peaks, position, duration, loopStart, loopEnd };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;

    const draw = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }
      const width = canvas.width;
      const height = canvas.height;
      const { peaks: data, position: playhead, duration: total, loopStart: start, loopEnd: end } = values.current;
      context.fillStyle = "#0d1120";
      context.fillRect(0, 0, width, height);
      context.strokeStyle = "#252d42";
      context.beginPath(); context.moveTo(0, height / 2); context.lineTo(width, height / 2); context.stroke();
      if (data.length) {
        const barWidth = width / data.length;
        context.fillStyle = "#00f5d4";
        for (let i = 0; i < data.length; i += 1) {
          const magnitude = Math.max(1, data[i] * height * 0.46);
          context.fillRect(i * barWidth, height / 2 - magnitude, Math.max(1, barWidth * 0.8), magnitude * 2);
        }
      }
      if (end > start && total > 0) {
        context.fillStyle = "rgba(155,93,229,0.18)";
        context.fillRect((start / total) * width, 0, ((end - start) / total) * width, height);
      }
      if (total > 0) {
        context.strokeStyle = "#fee440";
        context.lineWidth = 2 * dpr;
        context.beginPath(); context.moveTo((playhead / total) * width, 0); context.lineTo((playhead / total) * width, height); context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const secondsFromEvent = (event: { clientX: number; currentTarget: HTMLCanvasElement }): number => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  return <canvas ref={ref} className="h-40 w-full cursor-crosshair rounded-lg" aria-label="Waveform do playback; clique para posicionar"
    onPointerDown={(event) => onSeek?.(secondsFromEvent(event))}
    onContextMenu={(event) => { event.preventDefault(); onMarker?.("end", secondsFromEvent(event)); }}
    onDoubleClick={(event) => { event.preventDefault(); onMarker?.("start", secondsFromEvent(event)); }} />;
}
