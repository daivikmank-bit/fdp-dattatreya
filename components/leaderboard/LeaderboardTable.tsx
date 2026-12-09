"use client";
import { motion } from "motion/react";
import type { LeaderRow } from "@/lib/client/types";
import { Empty, Pill, ScoreCounter } from "@/components/game/ui";

const MEDAL = ["", "bg-amber text-navy-950", "bg-[#c9d7ef] text-navy-950", "bg-[#e0915a] text-navy-950"];

/** HUD-style leaderboard: rows are slabs, the top three wear coloured rank blocks, rows slide when ranks change. */
export function LeaderboardTable({ rows, highlight, big = false, limit }: { rows: LeaderRow[]; highlight?: string; big?: boolean; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const text = big ? "text-2xl" : "text-lg";
  if (!shown.length) return <Empty>No teams yet</Empty>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Leaderboard">
      <table className={`hud-table ${text}`}>
        <thead>
          <tr className="text-left">
            <th className="px-2 py-1">#</th>
            <th className="px-2 py-1">Team</th>
            {[1, 2, 3, 4, 5].map((n) => <th key={n} className="hidden px-2 py-1 text-right sm:table-cell">R{n}</th>)}
            <th className="px-2 py-1 text-right">Total</th>
            <th className="hidden px-2 py-1 text-right md:table-cell">Status</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const me = r.teamId === highlight;
            return (
              <motion.tr key={r.teamId} layout transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={me ? "!bg-coral/15 outline-2 -outline-offset-2 outline-coral" : ""}>
                <td className="w-12 px-2 py-1.5">
                  <span className={`inline-grid h-8 min-w-8 place-items-center px-1 ${(r.total > 0 && MEDAL[r.position]) || "text-mute"}`}>{r.position}</span>
                </td>
                <td className="max-w-[16rem] truncate px-2 py-1.5 tracking-[0.06em]">
                  {r.name} {me && <span className="ml-1 text-sm text-coral">(you)</span>} {r.tie && r.total > 0 && <Pill tone="amber">Tie</Pill>}
                </td>
                {r.rounds.map((p, i) => <td key={i} className="hidden px-2 py-1.5 text-right tabular-nums text-mute sm:table-cell">{p}</td>)}
                <td className="px-2 py-1.5 text-right tabular-nums text-cyan [text-shadow:0_0_12px_rgba(77,227,255,0.4)]"><ScoreCounter value={r.total} /></td>
                <td className="hidden whitespace-nowrap px-2 py-1.5 text-right text-sm uppercase tracking-[0.12em] text-mute md:table-cell">{r.status}</td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
