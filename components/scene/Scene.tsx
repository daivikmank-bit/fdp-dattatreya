import type { CSSProperties, ReactNode } from "react";
import { BOT, BOT_PAL, CLOUD_A, CLOUD_B, CLOUD_PAL, FISH, KELP, Pixel, SUB, SUB_PAL, SUN, SUN_PAL } from "./pixel";

/**
 * The world behind every page. One water column, seen at different depths:
 *  - "surface": sky, sun and drifting clouds over the waterline, the sub bobbing on the waves
 *  - "depth":   underwater, graded darker per round (1–5), with light rays, bubbles and fish
 *  - "abyss":   the facilitator's deep station: navy, a faint sonar grid, drifting marine snow
 * All motion is CSS (transform/opacity only) and switches off with prefers-reduced-motion.
 */

/** Water colours by depth level 0 (just below the surface) to 5 (the trench). */
export const WATER: [string, string][] = [
  ["#2a7fb3", "#0d3459"],
  ["#1d5c8c", "#0a2846"],
  ["#164a75", "#081f3a"],
  ["#103b61", "#06182e"],
  ["#0b2b4a", "#041224"],
  ["#081d35", "#020a16"],
];

// Deterministic "random" layouts (no hydration mismatch)
const BUBBLES = [
  { l: 6, s: 4, d: 11, dl: 0 }, { l: 14, s: 6, d: 14, dl: 3 }, { l: 23, s: 3, d: 9, dl: 6 }, { l: 31, s: 5, d: 13, dl: 1 },
  { l: 44, s: 3, d: 10, dl: 7 }, { l: 52, s: 6, d: 15, dl: 4 }, { l: 61, s: 4, d: 12, dl: 9 }, { l: 69, s: 3, d: 8, dl: 2 },
  { l: 77, s: 5, d: 14, dl: 5 }, { l: 85, s: 4, d: 11, dl: 8 }, { l: 92, s: 6, d: 16, dl: 0.5 }, { l: 38, s: 4, d: 12, dl: 10 },
];
const FISHES = [
  { t: 22, s: 3, d: 46, dl: -8, c: "#0a2440", flip: false },
  { t: 41, s: 2, d: 58, dl: -30, c: "#0b2a49", flip: true },
  { t: 63, s: 4, d: 64, dl: -14, c: "#08203a", flip: false },
  { t: 78, s: 2, d: 52, dl: -40, c: "#0a2643", flip: true },
];
const SNOW = Array.from({ length: 26 }, (_, i) => ({ l: (i * 37) % 100, t: (i * 53) % 100, s: 1 + (i % 3), d: 14 + (i % 7) * 3, dl: -(i * 1.7) }));

/** CRT vignette + scanlines. `over` puts the scanlines above the content (players, landing); otherwise they
 * texture only the background, which keeps QR codes and dense tables crisp (projector, admin). */
export function Crt({ over = true }: { over?: boolean }) {
  return (
    <>
      <div aria-hidden className="vignette fixed inset-0 z-[1]" />
      <div aria-hidden className={`scanlines fixed inset-0 ${over ? "z-[60]" : "z-[2]"}`} />
    </>
  );
}

export function Sky({ children }: { children?: ReactNode }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(180deg, #4fa9dc 0%, #8ccbeb 45%, #d8eef8 88%, #eef8fc 100%)" }}>
      {/* sun + bloom */}
      <div className="absolute right-[12%] top-[6%]">
        <div className="absolute -inset-16 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,236,170,0.75), rgba(255,236,170,0) 65%)", borderRadius: "50%" }} />
        <Pixel rows={SUN} palette={SUN_PAL} scale={9} className="relative" />
      </div>
      {/* clouds: two layers for parallax depth */}
      <Cloud rows={CLOUD_A} scale={7} top="8%" dur={140} delay={-30} />
      <Cloud rows={CLOUD_B} scale={6} top="22%" dur={110} delay={-80} />
      <Cloud rows={CLOUD_A} scale={4} top="34%" dur={170} delay={-120} opacity={0.85} />
      <Cloud rows={CLOUD_B} scale={9} top="3%" dur={200} delay={-10} opacity={0.9} />
      <Cloud rows={CLOUD_B} scale={4} top="46%" dur={95} delay={-50} opacity={0.75} />
      {children}
    </div>
  );
}

function Cloud({ rows, scale, top, dur, delay, opacity = 1 }: { rows: string[]; scale: number; top: string; dur: number; delay: number; opacity?: number }) {
  return (
    <div className="absolute left-0 animate-drift" style={{ top, opacity, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <Pixel rows={rows} palette={CLOUD_PAL} scale={scale} />
    </div>
  );
}

/** The waterline: a stepped wave band that slides sideways, with the sub riding it. */
export function Waterline({ sub = true, subLeft = "22%" }: { sub?: boolean; subLeft?: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0" style={{ height: 0 }}>
      {sub && (
        <div className="absolute bottom-[-10px] animate-bob" style={{ left: subLeft }}>
          <Pixel rows={SUB} palette={SUB_PAL} scale={5} />
        </div>
      )}
      <div className="absolute -bottom-[18px] left-0 h-[22px] w-[200%] animate-[waves_7s_linear_infinite]"
        style={{
          backgroundImage:
            "linear-gradient(180deg, transparent 0 6px, #2f8cc2 6px 10px, #2a7fb3 10px), linear-gradient(90deg, #2a7fb3 0 24px, transparent 24px 48px)",
          backgroundSize: "100% 100%, 48px 6px",
          backgroundRepeat: "no-repeat, repeat-x",
          backgroundPosition: "0 0, 0 6px",
        }} />
    </div>
  );
}

export function Water({ level = 1, rays = true, fish = true, kelp = false, className = "", style }: { level?: number; rays?: boolean; fish?: boolean; kelp?: boolean; className?: string; style?: CSSProperties }) {
  const [top, bottom] = WATER[Math.max(0, Math.min(5, level))];
  const rayOpacity = Math.max(0, 0.32 - level * 0.055);
  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden ${className}`} style={{ background: `linear-gradient(180deg, ${top} 0%, ${bottom} 70%, #030812 100%)`, ...style }}>
      {/* caustic light rays from the surface */}
      {rays && rayOpacity > 0 && (
        <div className="absolute -top-10 left-0 right-0 h-[75%] animate-rays" style={{ opacity: 1 }}>
          {[8, 22, 37, 55, 71, 86].map((l, i) => (
            <div key={l} className="absolute top-0 h-full" style={{
              left: `${l}%`, width: `${36 + (i % 3) * 22}px`,
              background: `linear-gradient(180deg, rgba(190,235,255,${rayOpacity}) 0%, rgba(190,235,255,0) 100%)`,
              transform: "skewX(-12deg)",
            }} />
          ))}
        </div>
      )}
      {/* rising bubbles */}
      {BUBBLES.map((b, i) => (
        <span key={i} className="absolute bottom-[-12px] animate-rise border-2 border-[rgba(190,235,255,0.55)]"
          style={{ left: `${b.l}%`, width: b.s * 2, height: b.s * 2, ["--rise-dur" as string]: `${b.d + level * 2}s`, animationDelay: `-${b.dl}s` } as CSSProperties} />
      ))}
      {/* schools of fish (silhouettes, fewer as it gets darker) */}
      {fish && FISHES.slice(0, Math.max(1, 4 - Math.floor(level / 2))).map((f, i) => (
        <div key={i} className="absolute left-0 animate-swim" style={{ top: `${f.t}%`, ["--swim-dur" as string]: `${f.d}s`, animationDelay: `${f.dl}s`, animationDirection: f.flip ? "reverse" : "normal" } as CSSProperties}>
          <div style={{ transform: f.flip ? "scaleX(1)" : "scaleX(-1)" }}>
            <Pixel rows={FISH} palette={{ F: f.c, E: "#4de3ff", T: f.c }} scale={f.s} />
          </div>
        </div>
      ))}
      {/* kelp forest on the floor */}
      {kelp && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between px-[3%] opacity-70">
          {[5, 8, 4, 9, 6, 7, 5, 10, 6, 8, 4, 7].map((h, i) => (
            <div key={i} className="flex flex-col" style={{ transformOrigin: "bottom", animation: `bob ${4 + (i % 3)}s ease-in-out ${-i}s infinite` }}>
              {Array.from({ length: Math.ceil(h / 4) }, (_, k) => <Pixel key={k} rows={KELP} palette={{ K: i % 2 ? "#0e3b3a" : "#0b2f33" }} scale={5} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Abyss() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(180deg, #12213b 0%, #0b1628 45%, #050a14 100%)" }}>
      {/* faint sonar grid */}
      <div className="absolute inset-0 opacity-[0.07]" style={{
        backgroundImage: "linear-gradient(#4de3ff 1px, transparent 1px), linear-gradient(90deg, #4de3ff 1px, transparent 1px)",
        backgroundSize: "48px 48px",
        maskImage: "radial-gradient(ellipse at 50% 20%, black 30%, transparent 80%)",
      }} />
      {/* sonar ring */}
      <div className="absolute left-1/2 top-[18%] h-[70vmin] w-[70vmin] -translate-x-1/2 border border-cyan/10" style={{ borderRadius: "50%" }} />
      <div className="absolute left-1/2 top-[18%] h-[40vmin] w-[40vmin] -translate-x-1/2 translate-y-[15vmin] border border-cyan/10" style={{ borderRadius: "50%" }} />
      {/* marine snow */}
      {SNOW.map((p, i) => (
        <span key={i} className="absolute animate-rise bg-[rgba(200,220,255,0.35)]"
          style={{ left: `${p.l}%`, top: `${p.t + 30}%`, width: p.s, height: p.s, ["--rise-dur" as string]: `${p.d * 3}s`, animationDelay: `${p.dl}s`, animationDirection: "reverse" } as CSSProperties} />
      ))}
    </div>
  );
}

/** Vertical depth gauge on the right edge. `value` in metres. */
export function DepthGauge({ value, max = 500, className = "" }: { value: number; max?: number; className?: string }) {
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <div aria-hidden className={`pointer-events-none fixed right-3 top-[18vh] z-[2] hidden h-[64vh] w-10 sm:block ${className}`}>
      <div className="absolute right-2 top-0 h-full w-[2px] bg-[rgba(125,147,184,0.35)]" />
      {Array.from({ length: 26 }, (_, i) => (
        <div key={i} className="absolute right-2 h-[2px] bg-[rgba(125,147,184,0.4)]" style={{ top: `${(i / 25) * 100}%`, width: i % 5 === 0 ? 12 : 6 }} />
      ))}
      {[0, 100, 200, 300, 400, 500].map((m) => (
        <div key={m} className="absolute right-5 -translate-y-1/2 text-[11px] tracking-widest text-mute/70" style={{ top: `${(m / max) * 100}%` }}>{m}m</div>
      ))}
      <div className="absolute right-0 flex -translate-y-1/2 items-center gap-1 transition-[top] duration-700 ease-out" style={{ top: `${pct * 100}%` }}>
        <span className="bg-coral px-1 text-xs tracking-widest text-navy-950">{Math.round(value)}M</span>
        <span className="h-0 w-0 border-y-[5px] border-l-[7px] border-y-transparent border-l-coral" />
      </div>
    </div>
  );
}

/** Fixed full-screen background for app pages. */
export function Scene({ variant, level = 1, gauge = true, crtOver = true }: { variant: "surface" | "depth" | "abyss"; level?: number; gauge?: boolean; crtOver?: boolean }) {
  return (
    <>
      <div aria-hidden className="fixed inset-0 z-0">
        {variant === "surface" && (
          <>
            <div className="absolute inset-x-0 top-0 h-[42%]"><Sky /></div>
            <div className="absolute inset-x-0 top-[42%] bottom-0"><Water level={0} fish /></div>
            <div className="absolute inset-x-0 top-[42%]"><Waterline subLeft="8%" /></div>
          </>
        )}
        {variant === "depth" && <Water level={level} kelp={level >= 4} />}
        {variant === "abyss" && <Abyss />}
      </div>
      {gauge && variant === "depth" && <DepthGauge value={level * 100} />}
      <Crt over={crtOver && variant !== "abyss"} />
    </>
  );
}

export function BotSprite({ scale = 4, className = "" }: { scale?: number; className?: string }) {
  return <Pixel rows={BOT} palette={BOT_PAL} scale={scale} className={className} />;
}
