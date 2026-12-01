import { useEffect, useRef } from "react";
import { livePitch } from "../store/useStudio";
import { NOTE_NAMES } from "../audio/dsp/pitch";

interface Props {
  targets?: Array<{ t: number; midi: number }>;
  duration?: number;
  lowMidi?: number;
  highMidi?: number;
}

export function PitchCanvas({ targets = [], duration = 30, lowMidi = 48, highMidi = 72 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const targetsRef = useRef(targets);
  targetsRef.current = targets;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;
    const trail: Array<{ t: number; midi: number }> = [];

    const draw = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }
      const width = canvas.width;
      const height = canvas.height;
      context.fillStyle = "#090a0f";
      context.fillRect(0, 0, width, height);
      const rows = highMidi - lowMidi + 1;
      const pitch = livePitch.current;
      const now = performance.now() / 1000;
      if (pitch && pitch.clarity > 0.35 && pitch.midi > lowMidi && pitch.midi < highMidi) {
        trail.push({ t: now, midi: pitch.midi });
      }
      while (trail.length && now - trail[0].t > duration) trail.shift();

      for (let midi = lowMidi; midi <= highMidi; midi += 1) {
        const y = height - ((midi - lowMidi) / rows) * height;
        const pc = ((midi % 12) + 12) % 12;
        context.strokeStyle = pc === 0 ? "#33405f" : "#1d2436";
        context.lineWidth = pc === 0 ? 1.5 : 1;
        context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
        if (pc === 0 || rect.width > 600) {
          context.fillStyle = "#7d879c";
          context.font = `${Math.max(9, 10 * dpr)}px monospace`;
          context.fillText(`${NOTE_NAMES[pc]}${Math.floor(midi / 12) - 1}`, 4 * dpr, y - 3 * dpr);
        }
      }

      const xFor = (t: number): number => width - ((now - t) / duration) * width;
      const yFor = (midi: number): number => height - ((midi - lowMidi) / rows) * height;
      context.strokeStyle = "#9b5de5";
      context.lineWidth = 2 * dpr;
      context.beginPath();
      trail.forEach((point, index) => {
        const x = xFor(point.t);
        const y = yFor(point.midi);
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.stroke();

      context.strokeStyle = "#00f5d4";
      context.lineWidth = 2 * dpr;
      for (const target of targetsRef.current.slice(-160)) {
        if (target.t <= now - duration || target.t > now + 0.2) continue;
        const x = xFor(target.t);
        const y = yFor(target.midi);
        context.beginPath(); context.arc(x, y, 3 * dpr, 0, Math.PI * 2); context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [duration, lowMidi, highMidi]);

  return <canvas ref={ref} className="h-full min-h-[320px] w-full rounded-lg" aria-label="Piano roll com a voz em tempo real" />;
}
