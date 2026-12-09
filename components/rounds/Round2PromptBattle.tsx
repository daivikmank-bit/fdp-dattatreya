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
      <mark key={m.index} className={`px-0.5 ${COLORS[m.criterion]}`} title={CRITERION_LABEL[m.criterion]}>
        {text.slice(m.index, m.index + m.phrase.length)}
      </mark>,
    );
    pos = m.index + m.phrase.length;
  }
  out.push(text.slice(pos));
  return <p className="prose-read whitespace-pre-wrap leading-relaxed">{out}</p>;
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
          <h3 className="mb-2 text-2xl uppercase tracking-[0.08em]">Your prompt</h3>
          <div className="border-2 border-line bg-navy-950/60 p-4 prose-read text-sm">{d?.matches ? <Highlighted text={answer.text} matches={d.matches} /> : answer.text}</div>
        </section>
        {d?.scores && (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-2xl uppercase tracking-[0.08em]">Indicative score: {feedback!.points}/20</h3>
              <span className="text-sm uppercase tracking-[0.14em] text-mute">Facilitator may adjust</span>
            </div>
            <div className="space-y-2">
              {CRITERIA.map((c) => (
                <div key={c} className="flex items-center gap-3 text-sm">
                  <span className={`w-32 shrink-0 px-1.5 py-0.5 text-center text-sm uppercase tracking-[0.1em] ${COLORS[c]}`}>{CRITERION_LABEL[c]}</span>
                  <div className="flex flex-1 gap-1" aria-hidden>
                    {[0, 1, 2, 3].map((k) => (
                      <span key={k} className={`h-3 flex-1 transition-colors duration-500 ${k < d.scores![c] ? "bg-cyan shadow-[0_0_8px_rgba(77,227,255,0.5)]" : "bg-line"}`} style={{ transitionDelay: `${k * 120}ms` }} />
                    ))}
                  </div>
                  <span className="w-8 text-right tabular-nums">{d.scores![c]}/4</span>
                </div>
              ))}
            </div>
            {d.grader === "llm" && d.rationale && (
              <p className="prose-read mt-3 border-l-4 border-cyan/60 bg-navy-950/60 p-3 text-sm text-[#c6d4ea]"><span className="text-cyan">AI grader:</span> {d.rationale}</p>
            )}
          </section>
        )}
        {extra?.improved && extra.improved.additions.length > 0 && (
          <section>
            <h3 className="mb-2 text-2xl uppercase tracking-[0.08em]">Your prompt, improved</h3>
            <div className="space-y-1 border-2 border-line bg-navy-950/60 p-4 prose-read text-sm">
              <p className="text-mute">{extra.improved.original}</p>
              {extra.improved.additions.map((a) => (
                <p key={a.criterion}><span className="text-success">+ {CRITERION_LABEL[a.criterion]}:</span> <em>{a.sentence}</em></p>
              ))}
            </div>
          </section>
        )}
        {extra?.modelPrompt && (
          <section>
            <h3 className="mb-2 text-2xl uppercase tracking-[0.08em]">Model prompt</h3>
            <p className="prose-read border-2 border-cyan/40 bg-cyan/5 p-4 text-sm leading-relaxed">{extra.modelPrompt}</p>
            {reveal?.whatMakesItEffective && (
              <ul className="mt-3 space-y-1 text-lg text-[#c6d4ea] [&>li]:before:mr-2 [&>li]:before:text-cyan [&>li]:before:content-['▸']">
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
        <div className="eyebrow text-[0.72rem]">Challenge</div>
        <h3 className="text-3xl uppercase leading-tight tracking-[0.06em]">{content.title}</h3>
        <p className="prose-read mt-2 text-[0.95rem] leading-relaxed text-[#c6d4ea]">{content.challenge}</p>
      </div>
      <label className="block">
        <span className="sr-only">Your prompt</span>
        <textarea
          className="input min-h-44 resize-y leading-relaxed" maxLength={content.maxChars} value={text} disabled={disabled}
          onChange={(e) => setText(e.target.value)} placeholder="Write your prompt here…"
        />
      </label>
      <div className="flex items-center justify-between">
        <span className={`text-sm tabular-nums ${text.length > content.maxChars - 50 ? "text-amber" : "text-mute"}`}>
          {text.length}/{content.maxChars}
        </span>
        <button className="btn btn-primary" disabled={disabled || !text.trim()} onClick={() => { sent.current = true; onSubmit({ text }); }}>
          Submit prompt
        </button>
      </div>
    </div>
  );
}
