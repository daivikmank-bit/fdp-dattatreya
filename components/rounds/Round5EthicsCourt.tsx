"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Gavel, ScrollText } from "lucide-react";
import type { R5Answer, R5Content, R5Key, Reveal, Verdict } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import { Choice } from "@/components/game/ui";
import { play } from "@/lib/client/sounds";

const VERDICTS: { id: Verdict; label: string }[] = [
  { id: "accept", label: "Accept" },
  { id: "reject", label: "Reject" },
  { id: "accept_conditions", label: "Accept with conditions" },
];
const label = (v: Verdict) => VERDICTS.find((x) => x.id === v)!.label;

export function Round5Question({
  content, answer, feedback, disabled, onSubmit,
}: { content: R5Content; answer?: R5Answer | null; feedback?: Feedback | null; disabled: boolean; onSubmit: (a: R5Answer) => void }) {
  const [verdict, setVerdict] = useState<Verdict | null>(answer?.verdict ?? null);
  const [just, setJust] = useState<string | null>(answer?.justification ?? null);
  const locked = !!answer || disabled;
  const key = feedback?.key as R5Key | undefined;
  const reveal = feedback?.reveal as (Reveal & { ruling?: string }) | undefined;
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reveal && answer) play("gavel");
  }, [reveal, answer]);

  return (
    <motion.div
      key={reveal ? "ruled" : "open"}
      animate={reveal && !reduce ? { x: [0, -6, 6, -3, 3, 0] } : {}}
      transition={{ duration: 0.35, delay: 0.3 }}
      className="space-y-4 border-2 border-amber/30 bg-gradient-to-b from-amber-950/40 to-navy-950/40 p-4 shadow-[inset_0_0_40px_rgba(255,209,102,0.05)]"
    >
      <div className="flex items-center gap-2 text-[0.8rem] uppercase tracking-[0.3em] text-amber">
        <ScrollText size={14} aria-hidden /> Case file · The Academic Ethics Committee
      </div>
      <h3 className="text-2xl uppercase tracking-[0.08em]">{content.caseTitle}</h3>
      <ul className="prose-read list-[square] space-y-1 pl-5 text-sm leading-relaxed text-[#c6d4ea] marker:text-amber">
        {content.evidence.map((e) => <li key={e}>{e}</li>)}
      </ul>
      <div className="border-l-4 border-amber bg-navy-950/60 p-4">
        <div className="eyebrow text-[0.72rem] text-amber">The motion</div>
        <p className="text-3xl uppercase leading-tight tracking-[0.06em] leading-snug sm:text-2xl">“{content.motion}”</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {VERDICTS.map((v) => (
          <Choice key={v.id} selected={verdict === v.id} disabled={locked} onClick={() => setVerdict(v.id)}
            tone={key ? (key.verdict === v.id ? "success" : verdict === v.id ? "danger" : undefined) : undefined}
            className="text-center text-xl uppercase tracking-[0.12em]">
            {v.label}
          </Choice>
        ))}
      </div>
      {verdict && (
        <div>
          <div className="eyebrow mb-3 text-[0.72rem] text-mute">Justification</div>
          <div className="space-y-2">
            {content.justifications.map((j) => (
              <Choice key={j.id} selected={just === j.id} disabled={locked} onClick={() => setJust(j.id)}
                tone={key ? (key.justification === j.id ? "success" : just === j.id ? "danger" : undefined) : undefined}>
                {j.text}
              </Choice>
            ))}
          </div>
        </div>
      )}
      {!answer && (
        <button className="btn btn-primary w-full" disabled={!verdict || !just || disabled}
          onClick={() => verdict && just && onSubmit({ verdict, justification: just })}>
          <Gavel size={18} aria-hidden /> Deliver verdict
        </button>
      )}
      {reveal && key && (
        <div className="relative border-2 border-amber/40 bg-amber/5 p-4" aria-live="polite">
          <motion.div
            initial={reduce ? false : { rotate: -60, y: -20, opacity: 0 }}
            animate={{ rotate: 0, y: 0, opacity: 1 }}
            transition={{ duration: 0.3, ease: "easeIn" }}
            className="absolute -top-5 right-4 origin-bottom-right text-amber"
            aria-hidden
          >
            <Gavel size={36} />
          </motion.div>
          <div className="text-xl uppercase tracking-[0.1em] text-amber">Committee ruling: {label(key.verdict)}</div>
          {reveal.ruling && <p className="mt-1 text-xl">{reveal.ruling}</p>}
          <p className="prose-read mt-2 text-sm leading-relaxed text-[#c6d4ea]">{reveal.explanation}</p>
          <div className="mt-2 text-2xl text-cyan">+{feedback!.points} / 4</div>
        </div>
      )}
    </motion.div>
  );
}
