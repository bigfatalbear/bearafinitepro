import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { useStudio } from "../store/useStudio";
import type { ToastKind } from "../types";

export function Button({ children, onClick, variant = "primary", disabled, title }: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean; title?: string;
}) {
  const styles = {
    primary: "bg-cyan/15 text-cyan border-cyan/40 hover:bg-cyan/25",
    ghost: "bg-white/5 text-white border-white/10 hover:bg-white/10",
    danger: "bg-red/15 text-red border-red/40 hover:bg-red/25",
  };
  return <button type="button" title={title} disabled={disabled} onClick={onClick} className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold tracking-wide transition-colors ${styles[variant]} disabled:opacity-40`}>{children}</button>;
}

export function MetricCard({ label, value, sub, color = "text-white" }: { label: string; value: string; sub?: string; color?: string }) {
  return <div className="panel min-w-0 p-4"><div className="label">{label}</div><div className={`readout mt-2 truncate text-3xl font-bold ${color}`}>{value}</div>{sub && <div className="mt-1 text-xs text-text-secondary">{sub}</div>}</div>;
}

export function StatusIndicator({ label, level }: { label: string; level: "ok" | "warning" | "error" }) {
  const colors = { ok: "bg-good shadow-[0_0_10px_#00ff87]", warning: "bg-yellow shadow-[0_0_10px_#fee440]", error: "bg-red shadow-[0_0_10px_#ff0055]" };
  return <span className="flex items-center gap-2 text-xs font-medium"><span className={`led ${colors[level]}`} />{label}</span>;
}

export function Knob({ label, value, min, max, step = 1, onChange, format }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void; format?: (value: number) => string;
}) {
  const [dragging, setDragging] = useState(false);
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -135 + ratio * 270;
  const commit = (next: number): void => onChange(Math.max(min, Math.min(max, Number(next.toFixed(4)))));
  return (
    <div className="flex w-24 flex-col items-center gap-2 select-none">
      <div className="relative h-16 w-16 cursor-ns-resize" role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} tabIndex={0}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); }}
        onPointerUp={() => setDragging(false)}
        onPointerMove={(event) => { if (!dragging) return; commit(value - event.movementY * (max - min) / 180); }}
        onDoubleClick={() => commit((min + max) / 2)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowRight") { event.preventDefault(); commit(value + step * (event.shiftKey ? 0.1 : 1)); }
          if (event.key === "ArrowDown" || event.key === "ArrowLeft") { event.preventDefault(); commit(value - step * (event.shiftKey ? 0.1 : 1)); }
        }}>
        <div className="absolute inset-0 rounded-full border-2 border-white/10 bg-gradient-to-b from-[#222940] to-[#0d1120]" />
        <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}><div className="absolute left-1/2 top-1 h-3 w-[3px] -translate-x-1/2 rounded bg-cyan shadow-[0_0_8px_#00f5d4]" /></div>
      </div>
      <div className="label text-center">{label}</div>
      <div className="readout text-xs text-cyan">{format ? format(value) : value.toFixed(2)}</div>
    </div>
  );
}

export function Fader({ label, value, min = 0, max = 1, step = 0.01, onChange }: {
  label: string; value: number; min?: number; max?: number; step?: number; onChange: (value: number) => void;
}) {
  return <label className="flex min-w-36 flex-1 flex-col gap-2"><span className="label">{label} <span className="readout text-cyan">{value.toFixed(2)}</span></span>
    <input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full" /></label>;
}

export function ConfirmDialog({ message, onConfirm, onCancel }: { message: string; onConfirm: () => void; onCancel: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true">
    <div className="panel w-full max-w-md p-6"><p className="mb-6 text-lg">{message}</p><div className="flex justify-end gap-3"><Button variant="ghost" onClick={onCancel}>Cancelar</Button><Button variant="danger" onClick={onConfirm}>Apagar tudo</Button></div></div>
  </div>;
}

const toastStyles: Record<ToastKind, string> = {
  success: "border-good/50 text-good", info: "border-cyan/50 text-cyan", warning: "border-yellow/50 text-yellow", error: "border-red/50 text-red",
};

export function Toasts() {
  const toasts = useStudio((state) => state.toasts);
  const dismiss = useStudio((state) => state.dismissToast);
  return <div className="pointer-events-none fixed bottom-24 right-4 z-50 flex w-80 flex-col gap-2">
    {toasts.map((toast) => <div key={toast.id} className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border bg-surface px-4 py-3 text-sm ${toastStyles[toast.kind]}`}>
      <span>{toast.text}</span><button type="button" aria-label="Fechar aviso" onClick={() => dismiss(toast.id)}><X size={16} /></button>
    </div>)}
  </div>;
}

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="panel grid min-h-56 place-items-center p-8 text-center"><div><p className="text-text-secondary">{title}</p><div className="mt-4 flex justify-center">{action}</div></div></div>;
}

export function CheckMark({ ok }: { ok: boolean }) {
  return ok ? <Check size={16} className="text-good" /> : <X size={16} className="text-red" />;
}
