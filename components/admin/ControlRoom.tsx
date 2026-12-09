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

  if (!s) return <div className="text-mute">{error ? error.message : "Loading…"}</div>;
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
        <button onClick={() => setQrBig(true)} className="border-2 border-cyan bg-white p-1.5 shadow-[4px_4px_0_#ff5d8f] transition-transform hover:-translate-y-0.5" aria-label="Enlarge QR code"><QRCodeSVG value={url} size={64} /></button>
        <div>
          <div className="eyebrow text-[0.7rem]">Control room · event</div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="chroma text-4xl uppercase tracking-[0.08em]">{ev.name}</h1>
            <Pill tone={STATUS_TONE[ev.status]}>{ev.status}</Pill>
            {ev.isDemo && <Pill tone="amber">DEMO</Pill>}
            <Pill>{ev.revealMode === "end_of_round" ? "answers at reveal" : "instant answers"}</Pill>
          </div>
          <div className="text-lg tracking-[0.1em] text-mute">
            Code <strong className="font-normal tracking-[0.3em] text-cyan">{ev.code}</strong>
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

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { k: "Teams", v: s.teams.length, c: "text-cyan" },
          { k: "Devices online", v: online, c: "text-success" },
          { k: "Depth", v: ev.currentRound >= 1 && ev.currentRound <= 5 ? `R${ev.currentRound} · ${ev.currentRound * 100}m` : ev.status === "finished" ? "Surfaced" : "Surface", c: "text-coral" },
          { k: "Answers in", v: s.perQuestion.reduce((a, q) => a + q.answered, 0), c: "text-amber" },
        ].map((t) => (
          <div key={t.k} className="glass px-4 py-3">
            <div className="eyebrow text-[0.68rem] text-mute">{t.k}</div>
            <div className={`mt-1 text-4xl leading-none tabular-nums ${t.c}`}>{t.v}</div>
          </div>
        ))}
      </div>

      {err && <div role="alert" className="border-2 border-danger/60 bg-danger/10 px-4 py-2 text-lg text-danger">{err}</div>}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* Round stepper + live timer */}
        <GlassCard className="space-y-5" hi>
          <div className="flex items-center gap-3"><h2 className="eyebrow">Dive control</h2><span className="dashed-rule flex-1" /></div>
          <div className="grid grid-cols-5 gap-2">
            {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => {
              const rr = s.rounds.find((x) => x.round_no === n);
              const active = ev.currentRound === n;
              return (
                <div key={n} title={ROUNDS[n].title} className={`border-2 px-2 py-2 transition-colors ${active ? "border-coral bg-coral/10 shadow-[0_0_16px_rgba(255,93,143,0.25)]" : rr?.status === "revealed" ? "border-cyan/50 bg-cyan/5" : "border-line"}`}>
                  <div className="flex items-baseline justify-between"><span className={`text-2xl ${active ? "text-coral" : "text-ink"}`}>R{n}</span><span className="hidden text-xs text-mute sm:inline">{n * 100}m</span></div>
                  <div className="truncate text-sm text-mute">{ROUNDS[n].title}</div>
                  <div className={`mt-1 text-xs uppercase tracking-[0.16em] ${rr?.status === "open" ? "text-success" : rr?.status === "revealed" ? "text-cyan" : "text-mute"}`}>{rr?.status ?? "locked"}</div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-5">
            {r && (phase === "open" || phase === "paused" || phase === "countdown") ? (
              <TimerRing msLeft={msLeft} totalMs={r.durationS * 1000} size={110} paused={phase === "paused"} />
            ) : (
              <div className="grid size-[110px] place-items-center border-2 border-dashed border-line text-center text-sm uppercase tracking-[0.16em] text-mute">{phase ?? ev.status}</div>
            )}
            <div className="flex-1 space-y-1 text-sm">
              {s.perQuestion.length > 0 && (
                <>
                  <div className="eyebrow text-[0.68rem] text-mute">Answers per question</div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.perQuestion.map((q) => (
                      <span key={q.id} className={`border px-2 py-0.5 text-base tabular-nums ${q.answered >= s.teams.length && s.teams.length > 0 ? "border-success/60 text-success" : "border-line-hi text-ink"}`}>Q{q.position} · {q.answered}/{s.teams.length}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Contextual controls */}
          <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-line pt-4">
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
          <div className="mb-3 flex items-center gap-3"><h2 className="eyebrow">Live leaderboard</h2><span className="dashed-rule flex-1" /></div>
          <LeaderboardTable rows={s.leaderboard} />
        </GlassCard>
      </div>

      {/* Round 1: "Cannot determine" per item, with an optional also-accept toggle */}
      {ev.currentRound === 1 && s.cannotStats.length > 0 && (
        <GlassCard>
          <h2 className="eyebrow mb-1">Round 1 · “Cannot determine” answers</h2>
          <p className="mb-3 text-lg text-mute">Tick an item to also accept “Cannot determine” for it. Existing answers are re-scored.</p>
          <div className="flex flex-wrap gap-2">
            {s.cannotStats.map((c) => (
              <label key={c.questionId} className={`flex min-h-[44px] cursor-pointer items-center gap-2 border-2 px-3 text-lg ${c.accepted ? "border-cyan bg-cyan/10" : "border-line hover:border-line-hi"}`}>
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
        <div className="mb-3 flex items-center gap-3"><h2 className="eyebrow">Teams aboard</h2><span className="dashed-rule flex-1" /><span className="text-lg text-mute">{s.teams.length}</span></div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Teams">
          <table className="hud-table text-lg">
            <thead className="text-left">
              <tr><th className="p-2">Team</th><th className="p-2">Captain</th><th className="p-2">Progress</th>{[1, 2, 3, 4, 5].map((n) => <th key={n} className="p-2 text-right">R{n}</th>)}<th className="p-2" /></tr>
            </thead>
            <tbody>
              {s.teams.map((t) => {
                const lb = s.leaderboard.find((l) => l.teamId === t.id);
                return (
                  <tr key={t.id}>
                    <td className="p-2"><span className={`mr-2 inline-block size-2.5 ${t.online ? "bg-success shadow-[0_0_8px_#6cf0a4]" : "bg-line-hi"}`} aria-label={t.online ? "online" : "offline"} />{t.name}{t.is_bot && " 🤖"}</td>
                    <td className="p-2 text-base text-mute">{t.captain_email ?? "PIN"}</td>
                    <td className="p-2 tabular-nums">
                      {ev.currentRound >= 1 && ev.currentRound <= 5 ? <>R{ev.currentRound}: {t.answered}/{s.totalQuestions} {t.completed && <Check size={14} className="inline text-success" />}</> : "–"}
                    </td>
                    {(lb?.rounds ?? [0, 0, 0, 0, 0]).map((p, i) => <td key={i} className="p-2 text-right tabular-nums">{p}</td>)}
                    <td className="p-2 text-right">
                      <button className="p-1 text-mute hover:text-danger" aria-label={`Remove ${t.name}`}
                        onClick={async () => { if (window.confirm(`Remove team "${t.name}" and all its answers?`)) { await api(`/api/admin/teams/${t.id}`, { method: "DELETE" }); void refresh(); } }}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!s.teams.length && <tr><td colSpan={9} className="p-6 text-center text-mute">No teams yet. Show the QR code<span className="animate-blink">_</span></td></tr>}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* End of game */}
      {ev.status === "finished" && (
        <GlassCard className="space-y-3">
          <h2 className="eyebrow flex items-center gap-2"><Swords size={16} /> End of game</h2>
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
            <div className="border-4 border-navy-950 bg-white p-6 shadow-[10px_10px_0_#ff5d8f]"><QRCodeSVG value={url} size={420} /></div>
            <div className="text-7xl tracking-[0.3em] text-cyan">{ev.code}</div>
            <div className="text-xl text-mute">{url}</div>
          </button>
        </Overlay>
      )}
      {pending && (
        <Overlay>
          <div className="glass relative max-w-md space-y-5 border-danger/60 p-6">
            <div className="eyebrow text-danger">Confirm action</div>
            <p className="text-xl leading-snug">{pending.text}</p>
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
