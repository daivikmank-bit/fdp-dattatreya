"use client";
import { useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Award, Crown, Medal } from "lucide-react";
import confetti from "canvas-confetti";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import type { LeaderRow } from "@/lib/client/types";
import { LeaderboardTable } from "./LeaderboardTable";
import { GlassCard } from "@/components/game/ui";
import { play } from "@/lib/client/sounds";

const BADGE_AT = 15;

export function Badges({ rounds }: { rounds: number[] }) {
  const earned = ([1, 2, 3, 4, 5] as RoundNo[]).filter((n) => rounds[n - 1] >= BADGE_AT);
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
      {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => {
        const on = earned.includes(n);
        return (
          <div key={n} className={`rounded-xl border p-3 text-center ${on ? "border-fuchsia/50 bg-violet/20" : "border-white/10 opacity-40"}`}>
            <Award className={`mx-auto ${on ? "text-fuchsia-300" : ""}`} aria-hidden />
            <div className="mt-1 text-sm font-semibold">{ROUNDS[n].badge}</div>
            <div className="text-xs text-white/60">{ROUNDS[n].competency}</div>
            <div className="text-xs tabular-nums text-white/50">{rounds[n - 1]}/20</div>
          </div>
        );
      })}
    </div>
  );
}

function RoundBars({ rows }: { rows: LeaderRow[] }) {
  const top = rows.slice(0, 5);
  const colors = ["#22D3EE", "#3B82F6", "#7C3AED", "#C026D3", "#34D399"];
  return (
    <div>
      <div className="flex h-48 items-end gap-4">
        {[0, 1, 2, 3, 4].map((ri) => (
          <div key={ri} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-40 w-full items-end justify-center gap-0.5">
              {top.map((t, ti) => (
                <div key={t.teamId} title={`${t.name}: ${t.rounds[ri]}`} className="w-full max-w-4 rounded-t"
                  style={{ height: `${(t.rounds[ri] / 20) * 100}%`, background: colors[ti] }} />
              ))}
            </div>
            <span className="text-xs text-white/60">R{ri + 1}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {top.map((t, i) => <span key={t.teamId} className="flex items-center gap-1"><span className="size-2.5 rounded-sm" style={{ background: colors[i] }} />{t.name}</span>)}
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
    const end = Date.now() + 2500;
    const frame = () => {
      confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors: ["#22D3EE", "#7C3AED", "#C026D3"] });
      confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors: ["#22D3EE", "#7C3AED", "#C026D3"] });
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
        <motion.h1 initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`font-display font-black text-gradient ${big ? "text-7xl" : "text-4xl sm:text-5xl"}`}>
          CONGRATULATIONS!
        </motion.h1>
        <p className={`mt-2 font-display font-semibold tracking-wide text-white/80 ${big ? "text-2xl" : ""}`}>YOU HAVE COMPLETED AI QUEST 2026</p>
      </div>

      {announced ? (
        <>
          {winner && (
            <GlassCard className="text-center">
              <Crown className="mx-auto text-amber" size={big ? 56 : 40} aria-hidden />
              <div className="text-sm uppercase tracking-widest text-white/60">Winning team</div>
              <div className={`font-display font-black ${big ? "text-6xl" : "text-3xl"}`}>{winner.name}</div>
              <div className="text-cyan">{winner.total} points</div>
            </GlassCard>
          )}
          <div className="grid grid-cols-3 items-end gap-3">
            {podium.map((p, i) => (
              <motion.div key={i} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.4, 0.8, 0.2][i] }}
                className={`glass flex flex-col items-center justify-end p-3 text-center ${["h-36", "h-48", "h-28"][i]}`}>
                {p ? (
                  <>
                    <Medal className={["text-slate-300", "text-amber", "text-orange-400"][i]} aria-hidden />
                    <div className="truncate font-semibold">{p.name}</div>
                    <div className="text-sm text-cyan">{p.total}</div>
                  </>
                ) : <span className="text-white/30">–</span>}
                <div className="font-display text-2xl font-black text-white/40">{[2, 1, 3][i]}</div>
              </motion.div>
            ))}
          </div>
        </>
      ) : (
        <GlassCard className="text-center text-white/70">The facilitator will announce the winners shortly…</GlassCard>
      )}

      {mine && (
        <GlassCard>
          <h2 className="mb-3 font-display text-lg font-semibold">Your AI fluency highlights · {mine.total}/100</h2>
          <Badges rounds={mine.rounds} />
        </GlassCard>
      )}

      {big && announced && (
        <GlassCard>
          <h2 className="mb-3 font-display text-lg font-semibold">Round-wise performance (top 5)</h2>
          <RoundBars rows={rows} />
        </GlassCard>
      )}

      {announced && (
        <GlassCard>
          <h2 className="mb-2 font-display text-lg font-semibold">Final rankings</h2>
          <LeaderboardTable rows={rows} highlight={myTeamId} big={big} limit={big ? 12 : undefined} />
        </GlassCard>
      )}

      <p className={`text-center font-display font-bold tracking-wide ${big ? "text-3xl" : "text-lg"}`}>
        THE FUTURE OF EDUCATION IS NOT HUMAN OR AI.<br /><span className="text-gradient">IT IS HUMAN + AI.</span>
      </p>
    </div>
  );
}
