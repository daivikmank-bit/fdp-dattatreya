"use client";
import { animate, motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BOT, BOT_PAL, Pixel, SUB, SUB_PAL } from "@/components/scene/pixel";

/* ------------------------------------------------------------------ motion presets */
export const ease = [0.22, 1, 0.36, 1] as const;
/** Elements "sink" into place: drop a little, fade in. */
export const sinkIn = { initial: { opacity: 0, y: -14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, ease } };
export const riseIn = { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, ease } };
export const stagger = (i: number, base = 0.06) => ({ ...riseIn, transition: { ...riseIn.transition, delay: i * base } });

/* ------------------------------------------------------------------ surfaces */
/** Panel: the square navy slab every screen is built from. `hi` gives it the cyan frame. */
export function GlassCard({ children, className = "", hi = false }: { children: ReactNode; className?: string; hi?: boolean }) {
  return <div className={`glass relative p-5 sm:p-6 ${hi ? "panel-hi" : ""} ${className}`}>{children}</div>;
}
export const Panel = GlassCard;

/** Panel that sinks into view (page sections). */
export function MotionPanel({ children, className = "", hi = false, delay = 0, ...rest }: { children: ReactNode; className?: string; hi?: boolean; delay?: number } & HTMLMotionProps<"div">) {
  return (
    <motion.div {...sinkIn} transition={{ ...sinkIn.transition, delay }} className={`glass relative p-5 sm:p-6 ${hi ? "panel-hi" : ""} ${className}`} {...rest}>
      {children}
    </motion.div>
  );
}

/** Small cyan label with a dashed rule running to the right: "DIVE IN ------". */
export function Eyebrow({ children, rule = false, className = "", tone = "cyan" }: { children: ReactNode; rule?: boolean; className?: string; tone?: "cyan" | "coral" | "mute" }) {
  const c = tone === "coral" ? "text-coral" : tone === "mute" ? "text-mute" : "text-cyan";
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className={`eyebrow whitespace-nowrap ${c}`}>{children}</span>
      {rule && <span className="dashed-rule flex-1" />}
    </div>
  );
}

/** Tag like "BETA · LIMITED TIME": a solid block of colour, square. */
export function Pill({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "cyan" | "violet" | "success" | "danger" | "amber" }) {
  const tones = {
    default: "border-line-hi text-mute bg-navy-900",
    cyan: "border-cyan bg-cyan text-navy-950",
    violet: "border-coral bg-coral text-navy-950",
    success: "border-success/70 text-success bg-success/10",
    danger: "border-danger/70 text-danger bg-danger/10",
    amber: "border-amber bg-amber text-navy-950",
  };
  return <span className={`inline-flex items-center gap-1 border px-2 py-[1px] text-[0.8rem] uppercase tracking-[0.16em] ${tones[tone]}`}>{children}</span>;
}

/** Question progress: square pixels; the current one is a wide cyan bar. */
export function ProgressDots({ total, current, done }: { total: number; current: number; done: Set<number> }) {
  return (
    <div className="flex items-center gap-1.5" role="img" aria-label={`Question ${current + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 transition-all duration-300 ${i === current ? "w-7 bg-cyan shadow-[0_0_10px_rgba(77,227,255,0.7)]" : done.has(i) ? "w-2.5 bg-coral" : "w-2.5 bg-line-hi"}`}
        />
      ))}
    </div>
  );
}

/**
 * Countdown: a segmented ring of square pixels that go dark as time runs out.
 * Cyan, amber at 30 s, coral-red at 10 s.
 */
export function TimerRing({ msLeft, totalMs, size = 72, paused = false }: { msLeft: number; totalMs: number; size?: number; paused?: boolean }) {
  const s = Math.ceil(msLeft / 1000);
  const frac = totalMs > 0 ? Math.max(0, Math.min(1, msLeft / totalMs)) : 0;
  const color = s <= 10 ? "#FF6B7D" : s <= 30 ? "#FFD166" : "#4DE3FF";
  const label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const segs = size >= 200 ? 60 : 32;
  const lit = Math.ceil(frac * segs);
  const r = size / 2 - Math.max(5, size / 18);
  const block = Math.max(3, size / 22);
  return (
    <div className={`relative shrink-0 ${s <= 10 && !paused && s > 0 ? "animate-[shake_0.5s_ease-in-out]" : ""}`} style={{ width: size, height: size }} role="timer" aria-label={`${s} seconds left`}>
      <svg width={size} height={size} shapeRendering="crispEdges" aria-hidden>
        {Array.from({ length: segs }, (_, i) => {
          const a = (i / segs) * Math.PI * 2 - Math.PI / 2;
          const x = size / 2 + r * Math.cos(a) - block / 2;
          const y = size / 2 + r * Math.sin(a) - block / 2;
          return <rect key={i} x={x} y={y} width={block} height={block} fill={i < lit ? color : "rgba(125,147,184,0.22)"} style={{ transition: "fill 300ms" }} />;
        })}
      </svg>
      <span className="absolute inset-0 grid place-items-center tabular-nums" style={{ color, fontSize: size / 3.4, textShadow: `0 0 ${size / 10}px ${color}66` }}>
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

/** Modal backdrop: dimmed water with scanlines; content sinks in. */
export function Overlay({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 grid place-items-center bg-navy-950/85 p-6">
      <div aria-hidden className="scanlines absolute inset-0" />
      <motion.div {...sinkIn} className="relative">{children}</motion.div>
    </motion.div>
  );
}

/** Answer tile. Selected = coral frame (as in a lit menu tile); results go green / red. */
export function Choice({
  selected, onClick, children, disabled, tone, className = "",
}: { selected?: boolean; onClick?: () => void; children: ReactNode; disabled?: boolean; tone?: "success" | "danger"; className?: string }) {
  const toneCls =
    tone === "success" ? "border-success bg-success/10 shadow-[0_0_18px_rgba(108,240,164,0.25)]"
    : tone === "danger" ? "border-danger bg-danger/10"
    : selected ? "border-coral bg-coral/10 shadow-[0_0_18px_rgba(255,93,143,0.25)]"
    : "border-line bg-navy-900/80 hover:border-cyan hover:-translate-y-0.5";
  return (
    <button type="button" aria-pressed={selected} disabled={disabled} onClick={onClick}
      className={`w-full min-h-[48px] border-2 px-4 py-3 text-left text-lg transition-[transform,border-color,background-color,box-shadow] duration-150 active:translate-y-0.5 disabled:cursor-default ${toneCls} ${className}`}>
      {children}
    </button>
  );
}

/** Wordmark: chromatic "AI QUEST", flickering like an old screen. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex items-baseline gap-2 uppercase ${small ? "text-2xl tracking-[0.12em]" : "text-5xl tracking-[0.14em] sm:text-7xl"}`}>
      <span className="chroma animate-flicker">AI Quest</span>
      <span className={small ? "text-cyan" : "text-cyan"}>2026</span>
    </span>
  );
}

/** Big hero title: outlined pixel letters split into coral and cyan. */
export function ChromaTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h1 className={`chroma-lg animate-flicker uppercase leading-[0.9] tracking-[0.08em] ${className}`}>{children}</h1>;
}

/* ------------------------------------------------------------------ loading */
/** Branded loader: the sub sinking on a line, "DIVING…" blinking. */
export function Loader({ label = "Diving" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 text-mute">
      <div className="relative h-24 w-40">
        <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-line-hi" />
        <motion.div className="absolute left-1/2 -translate-x-1/2" initial={{ top: 0 }} animate={{ top: [0, 52, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
          <Pixel rows={SUB} palette={SUB_PAL} scale={3} />
        </motion.div>
      </div>
      <div className="tracked text-lg">{label}<span className="animate-blink">…</span></div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

/** Full-screen centred loader/state used while a page fetches. */
export function ScreenState({ children }: { children: ReactNode }) {
  return <main className="relative z-10 grid flex-1 place-items-center p-6 text-center">{children}</main>;
}

export function Bot({ scale = 4, className = "" }: { scale?: number; className?: string }) {
  return <Pixel rows={BOT} palette={BOT_PAL} scale={scale} className={className} />;
}

/** Empty state: the bot and a line of text. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center text-mute">
      <Bot scale={4} className="animate-bob" />
      <div className="tracked text-sm">{children}</div>
    </div>
  );
}
