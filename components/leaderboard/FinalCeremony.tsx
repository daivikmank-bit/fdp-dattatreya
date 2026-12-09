"use client";
import { useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import type { LeaderRow } from "@/lib/client/types";
import { LeaderboardTable } from "./LeaderboardTable";
import { GlassCard } from "@/components/game/ui";
import { Icon } from "@/components/scene/pixel";
import { play } from "@/lib/client/sounds";

const BADGE_AT = 15;
const ROUND_ICON: Record<RoundNo, string> = { 1: "eye", 2: "pen", 3: "bug", 4: "hands", 5: "scale" };
const CONFETTI = ["#4DE3FF", "#FF5D8F", "#FFD166", "#F4F8FF"];

export function Badges({ rounds }: { rounds: number[] }) {
  const earned = ([1, 2, 3, 4, 5] as RoundNo[]).filter((n) => rounds[n - 1] >= BADGE_AT);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {([1, 2, 3, 4, 5] as RoundNo[]).map((n, i) => {
        const on = earned.includes(n);
        return (
          <motion.div key={n} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}
            className={`border-2 p-3 text-center ${on ? "border-coral bg-coral/10 shadow-[0_0_18px_rgba(255,93,143,0.2)]" : "border-line opacity-45"}`}>
            <Icon name={ROUND_ICON[n]} color={on ? "#ff5d8f" : "#7d93b8"} scale={4} className="mx-auto" />
            <div className="mt-2 text-lg uppercase tracking-[0.1em]">{ROUNDS[n].badge}</div>
            <div className="text-sm text-mute">{ROUNDS[n].competency}</div>
            <div className="text-sm tabular-nums text-cyan">{rounds[n - 1]}/20</div>
          </motion.div>
        );
      })}
    </div>
  );
}

/** Round-by-round bars for the top five, drawn as stacked pixel blocks. */
function RoundBars({ rows }: { rows: LeaderRow[] }) {
  const top = rows.slice(0, 5);
  const colors = ["#4DE3FF", "#FF5D8F", "#FFD166", "#6CF0A4", "#C9D7EF"];
  return (
    <div>
      <div className="flex h-56 items-end gap-6">
        {[0, 1, 2, 3, 4].map((ri) => (
          <div key={ri} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-48 w-full items-end justify-center gap-1">
              {top.map((t, ti) => (
                <motion.div key={t.teamId} title={`${t.name}: ${t.rounds[ri]}`} className="w-full max-w-5"
                  initial={{ height: 0 }} animate={{ height: `${(t.rounds[ri] / 20) * 100}%` }} transition={{ delay: 0.2 + ri * 0.1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ background: `repeating-linear-gradient(0deg, ${colors[ti]} 0 8px, transparent 8px 10px)` }} />
              ))}
            </div>
            <span className="text-lg tracking-[0.14em] text-mute">R{ri + 1}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-lg">
        {top.map((t, i) => <span key={t.teamId} className="flex items-center gap-2"><span className="size-3" style={{ background: colors[i] }} />{t.name}</span>)}
      </div>
    </div>
  );
}

export function FinalCeremony({ rows, announced, myTeamId, big = false }: { rows: LeaderRow[]; announced: boolean; myTeamId?: string; big?: boolean }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!announced) return;
    play("win");
    if (reduce) return;
    const end = Date.now() + 3000;
    const frame = () => {
      confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors: CONFETTI, shapes: ["square"] });
      confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors: CONFETTI, shapes: ["square"] });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [announced, reduce]);

  const podium = [rows.find((r) => r.position === 2), rows.find((r) => r.position === 1), rows.find((r) => r.position === 3)];
  const winner = rows.find((r) => r.position === 1);
  const mine = myTeamId ? rows.find((r) => r.teamId === myTeamId) : undefined;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="eyebrow text-[#0d2a4a]">Back at the surface · 500 m descended</div>
        <motion.h1 initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`mt-2 break-words uppercase leading-none text-white ${big ? "text-9xl tracking-[0.08em]" : "text-[2.4rem] tracking-[0.02em] min-[420px]:text-5xl sm:text-6xl sm:tracking-[0.08em]"}`}
          style={{ textShadow: "-4px 0 0 #ff5d8f, 4px 0 0 #4de3ff, 0 6px 0 rgba(5,10,20,0.45)" }}>
          Congratulations!
        </motion.h1>
        <p className={`mt-3 uppercase text-[#0d2a4a] ${big ? "text-3xl tracking-[0.3em]" : "text-lg tracking-[0.18em]"}`}>You have completed AI Quest 2026</p>
      </div>

      {announced ? (
        <>
          {winner && (
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.1, duration: 0.5 }}>
              <GlassCard className="text-center" hi>
                <div className="absolute -top-[14px] left-1/2 -translate-x-1/2 bg-amber px-3 text-base uppercase tracking-[0.24em] text-navy-950">Winning team</div>
                <Icon name="trophy" color="#ffd166" scale={big ? 9 : 6} className="mx-auto animate-bob" />
                <div className={`chroma mt-3 break-words uppercase tracking-[0.08em] ${big ? "text-8xl" : "text-5xl"}`}>{winner.name}</div>
                <div className={`mt-1 text-cyan ${big ? "text-4xl" : "text-2xl"}`}>{winner.total} points</div>
              </GlassCard>
            </motion.div>
          )}
          <div className="grid grid-cols-3 items-end gap-3">
            {podium.map((p, i) => (
              <motion.div key={i} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.5, 0.8, 0.2][i], duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center gap-2 text-center">
                {p ? (
                  <>
                    <div className={`w-full truncate px-1 uppercase tracking-[0.06em] ${big ? "text-3xl" : "text-xl"}`}>{p.name}</div>
                    <div className={`text-cyan ${big ? "text-2xl" : "text-lg"}`}>{p.total} pts</div>
                  </>
                ) : <span className="text-mute">–</span>}
                <div className={`grid w-full place-items-start border-2 pt-2 ${(big ? ["h-44", "h-60", "h-32"] : ["h-28", "h-40", "h-20"])[i]} ${["border-[#c9d7ef] bg-[#c9d7ef]/15", "border-amber bg-amber/15", "border-[#e0915a] bg-[#e0915a]/15"][i]}`}
                  style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(5,10,20,0.25) 0 2px, transparent 2px 10px)" }}>
                  <span className={`w-full text-center ${big ? "text-6xl" : "text-4xl"} ${["text-[#c9d7ef]", "text-amber", "text-[#e0915a]"][i]}`}>{[2, 1, 3][i]}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      ) : (
        <GlassCard className="text-center text-xl text-mute">The facilitator will announce the winners shortly<span className="animate-blink">_</span></GlassCard>
      )}

      {mine && (
        <GlassCard>
          <h2 className="eyebrow mb-4">Your AI fluency highlights · {mine.total}/100</h2>
          <Badges rounds={mine.rounds} />
        </GlassCard>
      )}

      {big && announced && (
        <GlassCard>
          <h2 className="eyebrow mb-4">Round-wise performance · top 5</h2>
          <RoundBars rows={rows} />
        </GlassCard>
      )}

      {announced && (
        <GlassCard>
          <h2 className="eyebrow mb-3">Final rankings</h2>
          <LeaderboardTable rows={rows} highlight={myTeamId} big={big} limit={big ? 12 : undefined} />
        </GlassCard>
      )}

      <p className={`glass py-5 text-center uppercase tracking-[0.14em] ${big ? "text-4xl" : "text-2xl"}`}>
        The future of education is not human or AI.<br /><span className="chroma text-cyan">It is human + AI.</span>
      </p>
    </div>
  );
}
