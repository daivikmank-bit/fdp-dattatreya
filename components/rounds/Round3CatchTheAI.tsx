"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { R3Answer, R3Content, R3Key, Reveal } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import { Choice } from "@/components/game/ui";

export function Round3Question({
  content, answer, feedback, disabled, onSubmit,
}: { content: R3Content; answer?: R3Answer | null; feedback?: Feedback | null; disabled: boolean; onSubmit: (a: R3Answer) => void }) {
  const [sel, setSel] = useState<number[]>(answer?.sentences ?? []);
  const [reason, setReason] = useState<string | null>(answer?.reason ?? null);
  const locked = !!answer || disabled;
  const key = feedback?.key as R3Key | undefined;
  const reveal = feedback?.reveal as Reveal | undefined;
  const reduce = useReducedMotion();

  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].slice(-3)));

  return (
    <div className="relative space-y-4">
      <div>
        <div className="eyebrow text-[0.72rem]">{content.topic}</div>
        <p className="prose-read mt-1 text-sm text-mute">Asked: {content.question}</p>
      </div>
      <div className="space-y-2 border-2 border-line bg-navy-950/60 p-3">
        <div className="flex items-center gap-2 px-1 text-sm uppercase tracking-[0.18em] text-mute"><span className="bg-cyan px-1 text-navy-950">AI</span> response · tap the wrong sentence</div>
        {content.sentences.map((s, i) => {
          const isWrong = key?.wrong.includes(i);
          const picked = sel.includes(i);
          const cls = key
            ? isWrong ? "border-danger bg-danger/15 line-through decoration-danger decoration-2" : picked ? "border-amber/60 bg-amber/10" : "border-transparent"
            : picked ? "border-coral bg-coral/15" : "border-transparent hover:border-line-hi hover:bg-navy-900/80";
          return (
            <button key={i} type="button" disabled={locked} aria-pressed={picked} onClick={() => toggle(i)}
              className={`prose-read block w-full min-h-[44px] border-2 px-3 py-2 text-left text-sm leading-relaxed transition-colors ${cls}`}>
              {s}
            </button>
          );
        })}
      </div>
      <div>
        <div className="eyebrow mb-3 text-[0.72rem] text-mute">Why is it wrong?</div>
        <div className="space-y-2">
          {content.reasons.map((r) => (
            <Choice key={r.id} selected={reason === r.id} disabled={locked} onClick={() => setReason(r.id)}
              tone={key ? (key.reason === r.id ? "success" : reason === r.id ? "danger" : undefined) : undefined}>
              {r.text}
            </Choice>
          ))}
        </div>
      </div>
      {!answer && (
        <button className="btn btn-primary w-full" disabled={!sel.length || !reason || disabled}
          onClick={() => reason && onSubmit({ sentences: sel, reason })}>
          Submit
        </button>
      )}
      {reveal && (
        <div className="relative overflow-hidden border-2 border-line bg-navy-950/60 p-4" aria-live="polite">
          <motion.div
            initial={reduce ? false : { scale: 2.2, rotate: -25, opacity: 0 }}
            animate={{ scale: 1, rotate: -8, opacity: 1 }}
            transition={{ duration: 0.6, ease: "backOut" }}
            className="pointer-events-none absolute right-3 top-3 border-2 border-danger bg-navy-950/80 px-2 py-1 text-base tracking-[0.2em] text-danger"
          >
            VERIFY BEFORE TRUSTING
          </motion.div>
          <div className={`mb-1 pr-40 text-2xl ${feedback!.points >= 3 ? "text-success" : "text-amber"}`}>+{feedback!.points} / 4</div>
          <p className="prose-read text-sm leading-relaxed text-[#c6d4ea]">{reveal.explanation}</p>
          {reveal.tip && <p className="mt-2 text-lg text-cyan">Tip: {reveal.tip}</p>}
        </div>
      )}
    </div>
  );
}
