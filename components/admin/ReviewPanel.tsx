"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { ROUNDS, type QuestionContent, type RoundNo } from "@/lib/content/types";
import { CRITERIA, CRITERION_LABEL, totalFromSliders, type Criterion } from "@/lib/scoring/round2-rubric";
import { api, useLive } from "@/lib/client/hooks";
import { GlassCard, Pill } from "@/components/game/ui";

type Sub = {
  id: string; team_id: string; question_id: string; answer: Record<string, unknown>; submitted_at: string;
  auto_points: number; auto_detail: Record<string, unknown> | null; override_points: number | null; override_by: string | null;
  override_reason: string | null; final_points: number;
};
type Data = {
  submissions: Sub[];
  questions: { id: string; position: number; kind: string; content: QuestionContent; max_points: number }[];
  teams: { id: string; name: string }[];
  adjustments: { team_id: string; kind: string; points: number; set_by: string; reason: string | null }[];
};

export function ReviewPanel({ id, initialRound }: { id: string; initialRound: number }) {
  const [round, setRound] = useState(initialRound);
  const { data, refresh, error } = useLive<Data>(`/api/admin/events/${id}/submissions?round=${round}`);
  const teamName = (tid: string) => data?.teams.find((t) => t.id === tid)?.name ?? "?";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/admin/events/${id}`} className="btn btn-ghost"><ArrowLeft size={18} /> Control room</Link>
        {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => (
          <button key={n} className={`btn ${round === n ? "btn-primary" : "btn-ghost"}`} onClick={() => setRound(n)}>R{n}</button>
        ))}
        <span className="ml-2 text-white/60">{ROUNDS[round as RoundNo].title}</span>
      </div>
      {error && <p className="text-danger">{error.message}</p>}
      {data && (
        <>
          {round === 4 && <QualityMarks teams={data.teams} subs={data.submissions} adjustments={data.adjustments} onSaved={refresh} />}
          {data.questions.map((q) => {
            const subs = data.submissions.filter((s) => s.question_id === q.id);
            return (
              <GlassCard key={q.id}>
                <h2 className="mb-3 font-display text-lg font-semibold">Q{q.position} · {summary(q.content)} <span className="text-sm text-white/50">({subs.length} answers, max {q.max_points})</span></h2>
                <div className="space-y-2">
                  {subs.map((s) => <SubRow key={s.id} sub={s} kind={q.kind} max={Number(q.max_points)} team={teamName(s.team_id)} onSaved={refresh} />)}
                  {!subs.length && <p className="text-sm text-white/50">No answers yet.</p>}
                </div>
              </GlassCard>
            );
          })}
        </>
      )}
    </div>
  );
}

function summary(c: QuestionContent) {
  switch (c.kind) {
    case "human_or_ai": return c.label;
    case "prompt": return c.title;
    case "catch_error": return c.topic;
    case "collab": return c.scenario;
    case "ethics": return c.caseTitle;
    default: return "";
  }
}

function answerText(kind: string, a: Record<string, unknown>) {
  switch (kind) {
    case "human_or_ai": return `${a.choice} (${a.confidence})`;
    case "prompt": return String(a.text);
    case "catch_error": return `sentence ${(a.sentences as number[]).map((n) => n + 1).join(",")} · reason ${a.reason}`;
    case "collab": return `card ${a.card} · ${a.justification} · risks [${(a.risks as string[]).join(", ")}]`;
    case "ethics": return `${a.verdict} · ${a.justification}`;
    default: return JSON.stringify(a);
  }
}

function SubRow({ sub, kind, max, team, onSaved }: { sub: Sub; kind: string; max: number; team: string; onSaved: () => void }) {
  const detail = sub.auto_detail ?? {};
  const initialSliders = (detail.override_sliders ?? detail.scores ?? {}) as Partial<Record<Criterion, number>>;
  const [sliders, setSliders] = useState<Record<Criterion, number>>(() => Object.fromEntries(CRITERIA.map((c) => [c, initialSliders[c] ?? 0])) as Record<Criterion, number>);
  const [points, setPoints] = useState<string>(sub.override_points?.toString() ?? "");
  const [reason, setReason] = useState(sub.override_reason ?? "");
  const [msg, setMsg] = useState<string | null>(null);

  const save = async (clear = false) => {
    try {
      await api(`/api/admin/submissions/${sub.id}`, {
        method: "PATCH",
        json: clear ? { points: null, reason: "cleared" } : kind === "prompt" ? { sliders, reason } : { points: Number(points), reason },
      });
      setMsg("Saved");
      onSaved();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{team}</strong>
        <Pill tone="cyan">{Number(sub.final_points)}/{max}</Pill>
        {sub.override_points !== null && <Pill tone="amber">override by {sub.override_by} (auto {Number(sub.auto_points)})</Pill>}
        <span className="ml-auto text-xs text-white/40">{new Date(sub.submitted_at).toLocaleTimeString()}</span>
      </div>
      <p className={`mt-1 ${kind === "prompt" ? "whitespace-pre-wrap rounded-lg bg-white/5 p-2" : "text-white/70"}`}>{answerText(kind, sub.answer)}</p>
      {kind === "collab" && typeof sub.answer.note === "string" && <p className="mt-1 rounded-lg bg-violet/15 p-2 italic">“{sub.answer.note}”</p>}

      <div className="mt-2 flex flex-wrap items-end gap-3">
        {kind === "prompt" ? (
          <>
            {CRITERIA.map((c) => (
              <label key={c} className="text-xs">
                <span className="block text-white/60">{CRITERION_LABEL[c]}: {sliders[c]}</span>
                <input type="range" min={0} max={4} step={1} value={sliders[c]} className="w-24 accent-cyan"
                  onChange={(e) => setSliders({ ...sliders, [c]: Number(e.target.value) })} />
              </label>
            ))}
            <span className="font-semibold">= {totalFromSliders(sliders)}/20</span>
          </>
        ) : (
          <label className="text-xs">
            <span className="block text-white/60">Override points</span>
            <input className="input w-24" type="number" min={0} max={max} step={0.5} value={points} onChange={(e) => setPoints(e.target.value)} />
          </label>
        )}
        <label className="min-w-48 flex-1 text-xs">
          <span className="block text-white/60">Reason (logged)</span>
          <input className="input" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={!reason.trim() || (kind !== "prompt" && points === "")} onClick={() => save()}><Save size={16} /> Save</button>
        {sub.override_points !== null && <button className="btn btn-ghost" onClick={() => save(true)}>Clear</button>}
        {msg && <span className="text-xs text-white/60">{msg}</span>}
      </div>
    </div>
  );
}

function QualityMarks({ teams, subs, adjustments, onSaved }: { teams: Data["teams"]; subs: Sub[]; adjustments: Data["adjustments"]; onSaved: () => void }) {
  return (
    <GlassCard>
      <h2 className="mb-1 font-display text-lg font-semibold">Round 4 quality of justification (0–2 per team)</h2>
      <p className="mb-3 text-sm text-white/60">Read each team&apos;s free-text notes below, then award a mark for the whole round.</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((t) => {
          const cur = adjustments.find((a) => a.team_id === t.id && a.kind === "quality");
          const notes = subs.filter((s) => s.team_id === t.id && s.answer.note).length;
          return (
            <div key={t.id} className="flex items-center gap-2 rounded-xl bg-white/5 p-2 text-sm">
              <span className="flex-1 truncate">{t.name} <span className="text-white/40">({notes} notes)</span></span>
              {[0, 1, 2].map((p) => (
                <button key={p} aria-pressed={Number(cur?.points) === p}
                  className={`size-9 rounded-lg border ${cur && Number(cur.points) === p ? "border-cyan bg-cyan/20" : "border-white/15"}`}
                  onClick={async () => { await api("/api/admin/adjustments", { method: "PUT", json: { teamId: t.id, roundNo: 4, kind: "quality", points: p, reason: "quality of justification" } }); onSaved(); }}>
                  {p}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
