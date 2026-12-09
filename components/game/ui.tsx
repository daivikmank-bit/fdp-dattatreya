"use client";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`glass p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function Pill({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "cyan" | "violet" | "success" | "danger" | "amber" }) {
  const tones = {
    default: "bg-white/10 text-white/80",
    cyan: "bg-cyan/15 text-cyan",
    violet: "bg-violet/25 text-fuchsia-200",
    success: "bg-success/15 text-success",
    danger: "bg-danger/15 text-danger",
    amber: "bg-amber/15 text-amber",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function ProgressDots({ total, current, done }: { total: number; current: number; done: Set<number> }) {
  return (
    <div className="flex items-center gap-1.5" role="img" aria-label={`Question ${current + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2 rounded-full transition-all ${i === current ? "w-6 bg-cyan" : done.has(i) ? "w-2 bg-electric" : "w-2 bg-white/20"}`}
        />
      ))}
    </div>
  );
}

/** Countdown ring: cyan, amber at 30 s, red at 10 s. */
export function TimerRing({ msLeft, totalMs, size = 72, paused = false }: { msLeft: number; totalMs: number; size?: number; paused?: boolean }) {
  const s = Math.ceil(msLeft / 1000);
  const frac = totalMs > 0 ? Math.max(0, Math.min(1, msLeft / totalMs)) : 0;
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = s <= 10 ? "#F87171" : s <= 30 ? "#FBBF24" : "#22D3EE";
  const label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={`${s} seconds left`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={5} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={5} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 250ms linear, stroke 300ms" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display font-bold tabular-nums" style={{ color, fontSize: size / 4.2 }}>
        {paused ? "II" : label}
      </span>
    </div>
  );
}

export function ScoreCounter({ value, className = "" }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (reduce) {
      prev.current = value;
      return;
    }
    const ctl = animate(prev.current, value, { duration: 0.8, onUpdate: (v) => setShown(Math.round(v * 10) / 10) });
    prev.current = value;
    return () => ctl.stop();
  }, [value, reduce]);
  return <span className={`tabular-nums ${className}`}>{reduce ? value : shown}</span>;
}

export function Overlay({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 grid place-items-center bg-navy-950/85 backdrop-blur-sm p-6">
      {children}
    </motion.div>
  );
}

export function Choice({
  selected, onClick, children, disabled, tone, className = "",
}: { selected?: boolean; onClick?: () => void; children: ReactNode; disabled?: boolean; tone?: "success" | "danger"; className?: string }) {
  const toneCls = tone === "success" ? "border-success bg-success/15" : tone === "danger" ? "border-danger bg-danger/15" : selected ? "border-cyan bg-cyan/15" : "border-white/15 bg-white/5 hover:bg-white/10";
  return (
    <button type="button" aria-pressed={selected} disabled={disabled} onClick={onClick}
      className={`w-full min-h-[44px] rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-default ${toneCls} ${className}`}>
      {children}
    </button>
  );
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`font-display font-bold tracking-tight ${small ? "text-lg" : "text-3xl sm:text-5xl"}`}>
      <span className="text-gradient">AI Quest</span> <span className="text-white/90">2026</span>
    </span>
  );
}
