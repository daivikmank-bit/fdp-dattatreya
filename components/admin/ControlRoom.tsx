"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Bot, Check, ClipboardList, Download, Eye, FastForward, Flag, MonitorPlay, Pause, Play, Plus, RotateCcw, Square, Swords, Trash2, Trophy, Users,
} from "lucide-react";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import type { RoundRow } from "@/lib/engine/state";
import type { LeaderRow, PublicState } from "@/lib/client/types";
import { api, useEventChannel, useLive, useNow, useServerOffset } from "@/lib/client/hooks";
import { GlassCard, Overlay, Pill, TimerRing } from "@/components/game/ui";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { joinUrl } from "@/components/game/Projector";
import { TiebreakAdmin } from "./TiebreakAdmin";

export type AdminState = PublicState & {
  rounds: RoundRow[];
  teams: { id: string; name: string; captain_email: string | null; is_bot: boolean; online: boolean; answered: number; completed: boolean }[];
  totalQuestions: number;
  perQuestion: { id: string; position: number; answered: number }[];
  leaderboard: LeaderRow[];
  tiebreaks: { id: string; question_id: string; team_ids: string[]; status: string; opens_at: string; closes_at: string }[];
  cannotStats: { questionId: string; position: number; count: number; accepted: boolean }[];
};

const STATUS_TONE: Record<string, "default" | "cyan" | "violet" | "success" | "danger" | "amber"> = {
  draft: "default", lobby: "cyan", running: "success", paused: "amber", finished: "violet",
};

export function ControlRoom({ id }: { id: string }) {
  const offset = useServerOffset();
  const now = useNow(offset, 500);
  const { data: s, error, refresh } = useLive<AdminState>(`/api/admin/events/${id}`);
  const onChange = useCallback(() => void refresh(), [refresh]);
  const { online } = useEventChannel(s?.event.code ?? null, onChange, { presenceKey: "admin", pollMs: 3000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [qrBig, setQrBig] = useState(false);
  const [pending, setPending] = useState<{ action: string; text: string } | null>(null);

  const act = async (action: string) => {
    setBusy(action);
    setErr(null);
    try {
      await api(`/api/admin/events/${id}/control`, { method: "POST", json: { action } });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!s) return <div className="text-white/50">{error ? error.message : "Loading…"}</div>;
  const ev = s.event;
  const r = s.round;
  const cur = s.rounds.find((x) => x.round_no === ev.currentRound);
  const phase = !r ? null : r.status !== "open" ? r.status : r.pausedAt ? "paused" : now < Date.parse(r.opensAt!) ? "countdown" : now > Date.parse(r.closesAt!) ? "timeup" : "open";
  const msLeft = r?.closesAt ? Math.max(0, Date.parse(r.closesAt) - (r.pausedAt ? Date.parse(r.pausedAt) : Math.max(now, Date.parse(r.opensAt!)))) : 0;
  const url = joinUrl(ev.code);

  const btn = ({ action, children, kind = "ghost", disabled = false }: { action: string; children: React.ReactNode; kind?: "primary" | "ghost" | "danger"; disabled?: boolean }) => (
    <button className={`btn btn-${kind}`} disabled={!!busy || disabled} onClick={() => act(action)}>{children}</button>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* Top bar */}
      <GlassCard className="flex flex-wrap items-center gap-4">
        <button onClick={() => setQrBig(true)} className="rounded-lg bg-white p-1.5" aria-label="Enlarge QR code"><QRCodeSVG value={url} size={64} /></button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold">{ev.name}</h1>
            <Pill tone={STATUS_TONE[ev.status]}>{ev.status}</Pill>
            {ev.isDemo && <Pill tone="amber">DEMO</Pill>}
            <Pill>{ev.revealMode === "end_of_round" ? "answers at reveal" : "instant answers"}</Pill>
          </div>
          <div className="text-sm text-white/60">
            Code <strong className="font-display tracking-widest text-cyan">{ev.code}</strong> · {s.teams.length} teams · {online} devices online
          </div>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {ev.isDemo && (
            <button className="btn btn-ghost" disabled={!!busy} onClick={async () => {
              setErr(null);
              try { await api(`/api/admin/events/${id}/bots`, { method: "POST", json: { count: 4 } }); await refresh(); } catch (e) { setErr((e as Error).message); }
            }}>
              <Bot size={18} /> Add 4 bots
            </button>
          )}
          <a className="btn btn-ghost" href={`/screen/${ev.code}`} target="_blank" rel="noreferrer"><MonitorPlay size={18} /> Projector</a>
          <Link className="btn btn-ghost" href={`/admin/events/${id}/review?round=${Math.min(5, Math.max(1, ev.currentRound))}`}><ClipboardList size={18} /> Review</Link>
        </div>
      </GlassCard>

      {err && <div role="alert" className="rounded-xl bg-danger/15 px-4 py-2 text-danger">{err}</div>}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* Round stepper + live timer */}
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => {
              const rr = s.rounds.find((x) => x.round_no === n);
              const active = ev.currentRound === n;
              return (
                <div key={n} className={`flex-1 rounded-xl border px-3 py-2 text-sm ${active ? "border-cyan bg-cyan/10" : "border-white/10"}`}>
                  <div className="font-semibold">R{n} · {ROUNDS[n].title}</div>
                  <div className="text-xs text-white/50">{rr?.status ?? "locked"}</div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-5">
            {r && (phase === "open" || phase === "paused" || phase === "countdown") ? (
              <TimerRing msLeft={msLeft} totalMs={r.durationS * 1000} size={110} paused={phase === "paused"} />
            ) : (
              <div className="grid size-[110px] place-items-center rounded-full border border-white/10 text-center text-xs text-white/50">{phase ?? ev.status}</div>
            )}
            <div className="flex-1 space-y-1 text-sm">
              {s.perQuestion.length > 0 && (
                <>
                  <div className="text-white/60">Answers per question</div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.perQuestion.map((q) => (
                      <span key={q.id} className="rounded-md bg-white/10 px-2 py-1 tabular-nums">Q{q.position}: {q.answered}/{s.teams.length}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Contextual controls */}
          <div className="flex flex-wrap gap-2">
            {ev.status === "draft" && btn({ action: "open_lobby", kind: "primary", children: <><Users size={18} /> Open lobby</> })}
            {(ev.status === "draft" || ev.status === "lobby") && btn({ action: "start_event", kind: ev.status === "lobby" ? "primary" : "ghost", children: <><Play size={18} /> Start event</> })}
            {cur && ev.status !== "finished" && (
              <>
                {(cur.status === "locked" || cur.status === "intro") && btn({ action: "start_timer", kind: "primary", disabled: ev.status !== "running", children: <><Play size={18} /> Start timer</> })}
                {ev.status === "running" && btn({ action: "pause", children: <><Pause size={18} /> Pause</> })}
                {ev.status === "paused" && btn({ action: "resume", kind: "primary", children: <><Play size={18} /> Resume</> })}
                {cur.status === "open" && btn({ action: "extend", children: <><Plus size={18} /> 30 s</> })}
                {cur.status === "open" && btn({ action: "close_round", children: <><Square size={18} /> Close</> })}
                {(cur.status === "closed" || phase === "timeup") && btn({ action: "reveal", kind: "primary", children: <><Eye size={18} /> Reveal</> })}
                {cur.status === "revealed" && ev.status === "running" && btn({ action: "next_round", kind: "primary", children: <><FastForward size={18} /> {ev.currentRound >= 5 ? "Finish → final screen" : "Next round"}</> })}
                <button className="btn btn-ghost" disabled={!!busy} onClick={() => setPending({ action: "reset_round", text: `Reset Round ${ev.currentRound}? All teams' answers, bonuses and completions for this round are deleted.` })}>
                  <RotateCcw size={18} /> Reset round
                </button>
              </>
            )}
            {ev.status === "finished" && !ev.winnersAnnounced && btn({ action: "announce_winners", kind: "primary", children: <><Trophy size={18} /> Announce winners</> })}
            {ev.status !== "finished" && (
              <button className="btn btn-danger ml-auto" disabled={!!busy} onClick={() => setPending({ action: "stop_event", text: "Emergency stop? The event ends now and the final screen shows the scores so far." })}>
                <Flag size={18} /> Stop event
              </button>
            )}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-2 font-display text-lg font-semibold">Live leaderboard</h2>
          <LeaderboardTable rows={s.leaderboard} />
        </GlassCard>
      </div>

      {/* Round 1: "Cannot determine" per item, with an optional also-accept toggle */}
      {ev.currentRound === 1 && s.cannotStats.length > 0 && (
        <GlassCard>
          <h2 className="mb-1 font-display text-lg font-semibold">Round 1 · “Cannot determine” answers</h2>
          <p className="mb-3 text-sm text-white/60">Tick an item to also accept “Cannot determine” for it. Existing answers are re-scored.</p>
          <div className="flex flex-wrap gap-2">
            {s.cannotStats.map((c) => (
              <label key={c.questionId} className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${c.accepted ? "border-cyan bg-cyan/10" : "border-white/15"}`}>
                <input type="checkbox" className="size-4 accent-cyan" checked={c.accepted} disabled={!!busy}
                  onChange={async (e) => {
                    setErr(null);
                    try { await api(`/api/admin/events/${id}/also-accept`, { method: "POST", json: { questionId: c.questionId, accept: e.target.checked } }); await refresh(); }
                    catch (er) { setErr((er as Error).message); }
                  }} />
                Item {c.position}: <strong className="tabular-nums">{c.count}</strong>
              </label>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Teams */}
      <GlassCard>
        <h2 className="mb-2 font-display text-lg font-semibold">Teams</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-white/50">
              <tr><th className="p-2">Team</th><th className="p-2">Captain</th><th className="p-2">Progress</th>{[1, 2, 3, 4, 5].map((n) => <th key={n} className="p-2 text-right">R{n}</th>)}<th className="p-2" /></tr>
            </thead>
            <tbody>
              {s.teams.map((t) => {
                const lb = s.leaderboard.find((l) => l.teamId === t.id);
                return (
                  <tr key={t.id} className="border-t border-white/5">
                    <td className="p-2"><span className={`mr-2 inline-block size-2 rounded-full ${t.online ? "bg-success" : "bg-white/20"}`} aria-label={t.online ? "online" : "offline"} />{t.name}{t.is_bot && " 🤖"}</td>
                    <td className="p-2 text-white/60">{t.captain_email ?? "PIN"}</td>
                    <td className="p-2 tabular-nums">
                      {ev.currentRound >= 1 && ev.currentRound <= 5 ? <>R{ev.currentRound}: {t.answered}/{s.totalQuestions} {t.completed && <Check size={14} className="inline text-success" />}</> : "–"}
                    </td>
                    {(lb?.rounds ?? [0, 0, 0, 0, 0]).map((p, i) => <td key={i} className="p-2 text-right tabular-nums">{p}</td>)}
                    <td className="p-2 text-right">
                      <button className="p-1 text-white/40 hover:text-danger" aria-label={`Remove ${t.name}`}
                        onClick={async () => { if (window.confirm(`Remove team "${t.name}" and all its answers?`)) { await api(`/api/admin/teams/${t.id}`, { method: "DELETE" }); void refresh(); } }}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!s.teams.length && <tr><td colSpan={9} className="p-4 text-center text-white/50">No teams yet. Show the QR code.</td></tr>}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* End of game */}
      {ev.status === "finished" && (
        <GlassCard className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Swords size={18} /> End of game</h2>
          <TiebreakAdmin id={id} state={s} now={now} onChange={refresh} />
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-ghost" href={`/api/admin/events/${id}/export?type=scores`}><Download size={18} /> Scores CSV</a>
            <a className="btn btn-ghost" href={`/api/admin/events/${id}/export?type=submissions`}><Download size={18} /> Submissions CSV</a>
          </div>
        </GlassCard>
      )}

      {qrBig && (
        <Overlay>
          <button className="flex flex-col items-center gap-4" onClick={() => setQrBig(false)} aria-label="Close QR code">
            <div className="rounded-2xl bg-white p-6"><QRCodeSVG value={url} size={420} /></div>
            <div className="font-display text-5xl font-black tracking-[0.3em] text-cyan">{ev.code}</div>
            <div className="text-white/60">{url}</div>
          </button>
        </Overlay>
      )}
      {pending && (
        <Overlay>
          <div className="glass max-w-md space-y-4 p-6">
            <p className="text-lg">{pending.text}</p>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setPending(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { const a = pending.action; setPending(null); void act(a); }}>Confirm</button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
