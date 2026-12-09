"use client";
import { motion } from "motion/react";
import type { LeaderRow } from "@/lib/client/types";
import { Pill, ScoreCounter } from "@/components/game/ui";

export function LeaderboardTable({ rows, highlight, big = false, limit }: { rows: LeaderRow[]; highlight?: string; big?: boolean; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const text = big ? "text-xl" : "text-sm";
  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${text}`}>
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-white/50">
            <th className="px-2 py-2">#</th>
            <th className="px-2 py-2">Team</th>
            {[1, 2, 3, 4, 5].map((n) => <th key={n} className="hidden px-2 py-2 text-right sm:table-cell">R{n}</th>)}
            <th className="px-2 py-2 text-right">Total</th>
            <th className="hidden px-2 py-2 text-right md:table-cell">Status</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <motion.tr key={r.teamId} layout transition={{ duration: 0.4 }}
              className={`border-t border-white/5 ${r.teamId === highlight ? "bg-cyan/10" : ""}`}>
              <td className="px-2 py-2 font-display font-bold">{r.position}</td>
              <td className="max-w-[14rem] truncate px-2 py-2 font-medium">
                {r.name} {r.tie && r.total > 0 && <Pill tone="amber">TIE</Pill>}
              </td>
              {r.rounds.map((p, i) => <td key={i} className="hidden px-2 py-2 text-right tabular-nums text-white/70 sm:table-cell">{p}</td>)}
              <td className="px-2 py-2 text-right font-display font-bold text-cyan"><ScoreCounter value={r.total} /></td>
              <td className="hidden px-2 py-2 text-right text-xs text-white/60 md:table-cell">{r.status}</td>
            </motion.tr>
          ))}
          {!shown.length && (
            <tr><td colSpan={9} className="px-2 py-6 text-center text-white/50">No teams yet</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
