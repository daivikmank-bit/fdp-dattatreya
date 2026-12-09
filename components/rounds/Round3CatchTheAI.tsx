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
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan">{content.topic}</div>
        <p className="text-white/70">Asked: {content.question}</p>
      </div>
      <div className="space-y-2 rounded-xl border border-white/10 bg-navy-950/50 p-3">
        <div className="px-1 text-xs font-semibold text-white/50">AI response: tap the wrong sentence</div>
        {content.sentences.map((s, i) => {
          const isWrong = key?.wrong.includes(i);
          const picked = sel.includes(i);
          const cls = key
            ? isWrong ? "border-danger bg-danger/15 line-through decoration-danger decoration-2" : picked ? "border-amber/60 bg-amber/10" : "border-transparent"
            : picked ? "border-danger bg-danger/20" : "border-transparent hover:bg-white/5";
          return (
            <button key={i} type="button" disabled={locked} aria-pressed={picked} onClick={() => toggle(i)}
              className={`block w-full min-h-[44px] rounded-lg border px-3 py-2 text-left leading-relaxed transition-colors ${cls}`}>
              {s}
            </button>
          );
        })}
      </div>
      <div>
        <div className="mb-2 text-sm text-white/70">Why is it wrong?</div>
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
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/5 p-4 text-sm" aria-live="polite">
          <motion.div
            initial={reduce ? false : { scale: 2.2, rotate: -25, opacity: 0 }}
            animate={{ scale: 1, rotate: -8, opacity: 1 }}
            transition={{ duration: 0.6, ease: "backOut" }}
            className="pointer-events-none absolute right-3 top-3 rounded-md border-2 border-danger px-2 py-1 font-display text-xs font-black tracking-widest text-danger"
          >
            VERIFY BEFORE TRUSTING
          </motion.div>
          <div className={`mb-1 pr-40 font-semibold ${feedback!.points >= 3 ? "text-success" : "text-amber"}`}>+{feedback!.points} / 4</div>
          <p className="text-white/85">{reveal.explanation}</p>
          {reveal.tip && <p className="mt-2 text-cyan">Tip: {reveal.tip}</p>}
        </div>
      )}
    </div>
  );
}
