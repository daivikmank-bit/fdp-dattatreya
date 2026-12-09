"use client";
import { useEffect, useRef, useState } from "react";
import type { R2Answer, R2Content, Reveal } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import { CRITERIA, CRITERION_LABEL, type Criterion, type Match } from "@/lib/scoring/round2-rubric";

const COLORS: Record<Criterion, string> = {
  context: "bg-cyan/25 text-cyan",
  role: "bg-violet/35 text-fuchsia-200",
  task: "bg-electric/30 text-blue-200",
  constraints: "bg-amber/20 text-amber",
  format: "bg-success/20 text-success",
};

function Highlighted({ text, matches }: { text: string; matches: Match[] }) {
  const sorted = [...matches].sort((a, b) => a.index - b.index);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const m of sorted) {
    if (m.index < pos) continue;
    out.push(text.slice(pos, m.index));
    out.push(
      <mark key={m.index} className={`rounded px-0.5 ${COLORS[m.criterion]}`} title={CRITERION_LABEL[m.criterion]}>
        {text.slice(m.index, m.index + m.phrase.length)}
      </mark>,
    );
    pos = m.index + m.phrase.length;
  }
  out.push(text.slice(pos));
  return <p className="whitespace-pre-wrap leading-relaxed">{out}</p>;
}

export function Round2Question({
  qid, content, answer, feedback, disabled, msLeft, onSubmit,
}: {
  qid: string; content: R2Content; answer?: R2Answer | null; feedback?: Feedback | null; disabled: boolean; msLeft: number;
  onSubmit: (a: R2Answer) => void;
}) {
  const draftKey = `aq_draft_${qid}`;
  const [text, setText] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem(draftKey) ?? "" : ""));
  const sent = useRef(false);
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  // Autosave every 3 s
  useEffect(() => {
    if (answer) return;
    const id = setInterval(() => localStorage.setItem(draftKey, textRef.current), 3000);
    return () => clearInterval(id);
  }, [answer, draftKey]);

  // Auto-submit at 0 so typed work is never lost (server allows a short grace).
  useEffect(() => {
    if (!answer && !sent.current && msLeft <= 300 && msLeft > -1500 && textRef.current.trim()) {
      sent.current = true;
      onSubmit({ text: textRef.current });
    }
  }, [msLeft, answer, onSubmit]);

  if (answer) {
    const d = feedback?.detail as { scores?: Record<Criterion, number>; matches?: Match[]; grader?: string; rationale?: string } | undefined;
    const extra = feedback?.extra as { improved?: { original: string; additions: { criterion: Criterion; sentence: string }[] }; modelPrompt?: string } | undefined;
    const reveal = feedback?.reveal as (Reveal & { whatMakesItEffective?: string[] }) | undefined;
    return (
      <div className="space-y-5" aria-live="polite">
        <section>
          <h3 className="mb-2 font-display text-lg font-semibold">Your prompt</h3>
          <div className="rounded-xl bg-white/5 p-4 text-sm">{d?.matches ? <Highlighted text={answer.text} matches={d.matches} /> : answer.text}</div>
        </section>
        {d?.scores && (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="font-display text-lg font-semibold">Indicative score: {feedback!.points}/20</h3>
              <span className="text-xs text-white/50">Your facilitator may adjust</span>
            </div>
            <div className="space-y-2">
              {CRITERIA.map((c) => (
                <div key={c} className="flex items-center gap-3 text-sm">
                  <span className={`w-28 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-semibold ${COLORS[c]}`}>{CRITERION_LABEL[c]}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-violet to-cyan transition-all duration-700" style={{ width: `${(d.scores![c] / 4) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right tabular-nums">{d.scores![c]}/4</span>
                </div>
              ))}
            </div>
            {d.grader === "llm" && d.rationale && (
              <p className="mt-3 rounded-xl bg-white/5 p-3 text-sm text-white/80"><span className="font-semibold text-cyan">AI grader:</span> {d.rationale}</p>
            )}
          </section>
        )}
        {extra?.improved && extra.improved.additions.length > 0 && (
          <section>
            <h3 className="mb-2 font-display text-lg font-semibold">Your prompt, improved</h3>
            <div className="space-y-1 rounded-xl bg-white/5 p-4 text-sm">
              <p className="text-white/70">{extra.improved.original}</p>
              {extra.improved.additions.map((a) => (
                <p key={a.criterion}><span className="font-semibold text-success">+ {CRITERION_LABEL[a.criterion]}:</span> <em>{a.sentence}</em></p>
              ))}
            </div>
          </section>
        )}
        {extra?.modelPrompt && (
          <section>
            <h3 className="mb-2 font-display text-lg font-semibold">Model prompt</h3>
            <p className="rounded-xl border border-cyan/30 bg-cyan/5 p-4 text-sm italic">{extra.modelPrompt}</p>
            {reveal?.whatMakesItEffective && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-white/80">
                {reveal.whatMakesItEffective.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan">Challenge</div>
        <h3 className="font-display text-xl font-semibold">{content.title}</h3>
        <p className="mt-1 text-white/80">{content.challenge}</p>
      </div>
      <label className="block">
        <span className="sr-only">Your prompt</span>
        <textarea
          className="input min-h-44 resize-y leading-relaxed" maxLength={content.maxChars} value={text} disabled={disabled}
          onChange={(e) => setText(e.target.value)} placeholder="Write your prompt here…"
        />
      </label>
      <div className="flex items-center justify-between">
        <span className={`text-sm tabular-nums ${text.length > content.maxChars - 50 ? "text-amber" : "text-white/50"}`}>
          {text.length}/{content.maxChars}
        </span>
        <button className="btn btn-primary" disabled={disabled || !text.trim()} onClick={() => { sent.current = true; onSubmit({ text }); }}>
          Submit prompt
        </button>
      </div>
    </div>
  );
}
