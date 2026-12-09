"use client";
import { useState } from "react";
import type { TiebreakContent } from "@/lib/content/types";
import { api } from "@/lib/client/hooks";
import { Pill, TimerRing } from "@/components/game/ui";
import type { AdminState } from "./ControlRoom";

type Detect = {
  ties: { position: number; total: number; teams: { id: string; name: string }[] }[];
  bank: { id: string; content: TiebreakContent }[];
  used: string[];
};

export function TiebreakAdmin({ id, state, now, onChange }: { id: string; state: AdminState; now: number; onChange: () => void }) {
  const [d, setD] = useState<Detect | null>(null);
  const [qid, setQid] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);
  const open = state.tiebreaks.find((t) => t.status === "open");
  const name = (tid: string) => state.teams.find((t) => t.id === tid)?.name ?? tid.slice(0, 6);

  const call = async (json: object) => {
    setMsg(null);
    try {
      const r = await api<Detect & { ranked?: { teamId: string; rank: number }[] }>(`/api/admin/events/${id}/tiebreak`, { method: "POST", json });
      onChange();
      return r;
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="space-y-3">
      {open ? (
        <div className="flex items-center gap-4 border-2 border-amber/50 bg-amber/5 p-3">
          <TimerRing msLeft={Math.max(0, Date.parse(open.closes_at) - Math.max(now, Date.parse(open.opens_at)))} totalMs={30_000} size={64} />
          <div className="flex-1 text-lg">Tie-break running: {open.team_ids.map(name).join(" vs ")}</div>
          <button className="btn btn-primary" disabled={now < Date.parse(open.closes_at)} onClick={() => call({ action: "decide", tiebreakId: open.id })}>
            Decide
          </button>
        </div>
      ) : (
        <button className="btn btn-ghost" onClick={async () => { const r = await call({ action: "detect" }); if (r) { setD(r); setQid(r.bank.find((b) => !r.used.includes(b.id))?.id ?? ""); } }}>
          Detect ties (top 3)
        </button>
      )}
      {d && !open && (
        d.ties.length === 0 ? (
          <p className="text-sm text-success">No ties in the top 3.</p>
        ) : (
          <div className="space-y-2">
            <select className="input" value={qid} onChange={(e) => setQid(e.target.value)}>
              {d.bank.map((b) => (
                <option key={b.id} value={b.id}>{d.used.includes(b.id) ? "(used) " : ""}{b.content.question}</option>
              ))}
            </select>
            {d.ties.map((t) => (
              <div key={t.position} className="flex flex-wrap items-center gap-2 border-2 border-line bg-navy-950/50 p-3 text-sm">
                <Pill tone="amber">Position {t.position} · {t.total} pts</Pill>
                {t.teams.map((x) => x.name).join(" vs ")}
                <button className="btn btn-primary ml-auto" disabled={!qid} onClick={async () => { await call({ action: "start", teamIds: t.teams.map((x) => x.id), questionId: qid }); setD(null); }}>
                  Start 30 s tie-break
                </button>
              </div>
            ))}
          </div>
        )
      )}
      {state.tiebreaks.filter((t) => t.status === "decided").length > 0 && (
        <p className="text-xs text-mute">{state.tiebreaks.filter((t) => t.status === "decided").length} tie-break(s) decided; the leaderboard uses the results.</p>
      )}
      {msg && <p className="text-sm text-danger">{msg}</p>}
    </div>
  );
}
