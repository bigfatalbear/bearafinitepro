import { useEffect, useRef } from "react";
import { engine } from "../audio/engine";

export function SpectrumCanvas({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;
    const bins = new Uint8Array(1024);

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
      if (activeRef.current && engine.getSpectrum(bins)) {
        const bars = 96;
        const step = Math.max(1, Math.floor(bins.length / bars));
        const barWidth = width / bars;
        for (let i = 0; i < bars; i += 1) {
          let max = 0;
          for (let j = 0; j < step; j += 1) max = Math.max(max, bins[i * step + j] ?? 0);
          const magnitude = (max / 255) * height;
          context.fillStyle = i < bars / 3 ? "#00f5d4" : i < bars * 0.7 ? "#9b5de5" : "#f15bb5";
          context.fillRect(i * barWidth, height - magnitude, Math.max(1, barWidth - 2 * dpr), magnitude);
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} className="h-32 w-full rounded-lg" aria-label="Espectro de frequência em tempo real" />;
}
