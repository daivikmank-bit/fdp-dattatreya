"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Download, Save } from "lucide-react";
import { ROUNDS, type QuestionContent, type RoundNo } from "@/lib/content/types";
import { CRITERIA, CRITERION_LABEL, totalFromSliders, type Criterion } from "@/lib/scoring/round2-rubric";
import { api, useLive } from "@/lib/client/hooks";
import { GlassCard, Pill, Skeleton } from "@/components/game/ui";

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="animate-sink">
          <Link href={`/admin/events/${id}`} className="inline-flex items-center gap-1 text-sm uppercase tracking-[0.2em] text-mute hover:text-cyan"><ArrowLeft size={14} /> Control room</Link>
          <h1 className="chroma mt-1 text-5xl uppercase tracking-[0.1em]">Answer review</h1>
          <div className="eyebrow mt-1 text-coral">Round {round} · {ROUNDS[round as RoundNo].title}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-ghost" href={`/api/admin/events/${id}/export?type=scores`}><Download size={16} /> Scores CSV</a>
          <a className="btn btn-ghost" href={`/api/admin/events/${id}/export?type=submissions`}><Download size={16} /> Submissions CSV</a>
        </div>
      </div>
      <div className="grid grid-cols-5 gap-2" role="tablist" aria-label="Round">
        {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => (
          <button key={n} role="tab" aria-selected={round === n} onClick={() => setRound(n)}
            className={`border-2 px-2 py-2 text-left transition-colors ${round === n ? "border-coral bg-coral/10" : "border-line bg-navy-900/70 hover:border-line-hi"}`}>
            <span className={`block text-2xl ${round === n ? "text-coral" : "text-ink"}`}>R{n}</span>
            <span className="block truncate text-sm text-mute">{ROUNDS[n].theme}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="border-2 border-danger/60 bg-danger/10 px-3 py-2 text-danger">{error.message}</p>}
      {!data && !error && <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-40" />)}</div>}
      {data && (
        <>
          {round === 4 && <QualityMarks teams={data.teams} subs={data.submissions} adjustments={data.adjustments} onSaved={refresh} />}
          {data.questions.map((q) => {
            const subs = data.submissions.filter((s) => s.question_id === q.id);
            return (
              <GlassCard key={q.id}>
                <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="bg-cyan px-2 text-lg text-navy-950">Q{q.position}</span>
                  <h2 className="min-w-0 flex-1 text-xl tracking-[0.04em]">{summary(q.content)}</h2>
                  <span className="text-base text-mute">{subs.length} answers · max {q.max_points}</span>
                </div>
                <div className="space-y-2">
                  {subs.map((s) => <SubRow key={s.id} sub={s} kind={q.kind} max={Number(q.max_points)} team={teamName(s.team_id)} onSaved={refresh} />)}
                  {!subs.length && <p className="py-2 text-lg text-mute">No answers yet<span className="animate-blink">_</span></p>}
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
    <div className="border-2 border-line bg-navy-950/40 p-3 transition-colors hover:border-line-hi">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-xl font-normal tracking-[0.06em]">{team}</strong>
        <Pill tone="cyan">{Number(sub.final_points)}/{max}</Pill>
        {sub.override_points !== null && <Pill tone="amber">override by {sub.override_by} (auto {Number(sub.auto_points)})</Pill>}
        <span className="ml-auto text-xs text-mute/80">{new Date(sub.submitted_at).toLocaleTimeString()}</span>
      </div>
      <p className={`prose-read mt-2 text-sm ${kind === "prompt" ? "whitespace-pre-wrap border border-line bg-navy-950/60 p-2" : "text-[#c6d4ea]"}`}>{answerText(kind, sub.answer)}</p>
      {kind === "collab" && typeof sub.answer.note === "string" && <p className="mt-1 prose-read border-l-4 border-coral bg-coral/10 p-2 text-sm">“{sub.answer.note}”</p>}

      <div className="mt-2 flex flex-wrap items-end gap-3">
        {kind === "prompt" ? (
          <>
            {CRITERIA.map((c) => (
              <label key={c} className="text-xs">
                <span className="block text-mute">{CRITERION_LABEL[c]}: {sliders[c]}</span>
                <input type="range" min={0} max={4} step={1} value={sliders[c]} className="w-24 accent-cyan"
                  onChange={(e) => setSliders({ ...sliders, [c]: Number(e.target.value) })} />
              </label>
            ))}
            <span className="border-2 border-cyan px-2 text-xl text-cyan">= {totalFromSliders(sliders)}/20</span>
          </>
        ) : (
          <label className="text-xs">
            <span className="block text-mute">Override points</span>
            <input className="input w-24" type="number" min={0} max={max} step={0.5} value={points} onChange={(e) => setPoints(e.target.value)} />
          </label>
        )}
        <label className="min-w-48 flex-1 text-xs">
          <span className="block text-mute">Reason (logged)</span>
          <input className="input" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={!reason.trim() || (kind !== "prompt" && points === "")} onClick={() => save()}><Save size={16} /> Save</button>
        {sub.override_points !== null && <button className="btn btn-ghost" onClick={() => save(true)}>Clear</button>}
        {msg && <span className="text-xs text-mute">{msg}</span>}
      </div>
    </div>
  );
}

function QualityMarks({ teams, subs, adjustments, onSaved }: { teams: Data["teams"]; subs: Sub[]; adjustments: Data["adjustments"]; onSaved: () => void }) {
  return (
    <GlassCard>
      <h2 className="eyebrow mb-1">Round 4 · quality of justification (0–2 per team)</h2>
      <p className="mb-3 text-lg text-mute">Read each team&apos;s free-text notes below, then award a mark for the whole round.</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((t) => {
          const cur = adjustments.find((a) => a.team_id === t.id && a.kind === "quality");
          const notes = subs.filter((s) => s.team_id === t.id && s.answer.note).length;
          return (
            <div key={t.id} className="flex items-center gap-2 border-2 border-line bg-navy-950/50 p-2 text-lg">
              <span className="flex-1 truncate">{t.name} <span className="text-mute/80">({notes} notes)</span></span>
              {[0, 1, 2].map((p) => (
                <button key={p} aria-pressed={Number(cur?.points) === p}
                  className={`size-9 border-2 text-lg transition-colors ${cur && Number(cur.points) === p ? "border-coral bg-coral/15 text-coral" : "border-line hover:border-cyan"}`}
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
