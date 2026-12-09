"use client";
import { useState } from "react";
import { Bot, Clock, Sparkles, User, Users } from "lucide-react";
import type { R4Answer, R4Content, R4Key, Reveal } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import { Choice, Pill } from "@/components/game/ui";

const ICON = { A: User, B: Bot, C: Users } as const;

export function Round4Question({
  content, answer, feedback, disabled, onSubmit,
}: { content: R4Content; answer?: R4Answer | null; feedback?: Feedback | null; disabled: boolean; onSubmit: (a: R4Answer) => void }) {
  const [card, setCard] = useState<R4Answer["card"] | null>(answer?.card ?? null);
  const [just, setJust] = useState<string | null>(answer?.justification ?? null);
  const [risks, setRisks] = useState<string[]>(answer?.risks ?? []);
  const [note, setNote] = useState(answer?.note ?? "");
  const locked = !!answer || disabled;
  const key = feedback?.key as R4Key | undefined;
  const reveal = feedback?.reveal as (Reveal & { whenOther?: string; factors?: string[] }) | undefined;

  return (
    <div className="space-y-5">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan">Scenario</div>
        <h3 className="font-display text-xl font-semibold">{content.scenario}</h3>
        <p className="mt-1 text-white/80">{content.brief}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {content.cards.map((c) => {
          const Icon = ICON[c.id];
          const tone = key ? (key.card === c.id ? "border-success bg-success/10" : card === c.id ? "border-danger bg-danger/10" : "border-white/10") : card === c.id ? "border-cyan bg-cyan/10" : "border-white/10 hover:bg-white/5";
          return (
            <button key={c.id} type="button" disabled={locked} aria-pressed={card === c.id} onClick={() => setCard(c.id)}
              className={`rounded-xl border p-4 text-left transition-colors ${tone}`}>
              <div className="mb-2 flex items-center gap-2 font-display font-semibold">
                <span className="text-white/50">{c.id}</span><Icon size={18} aria-hidden /> {c.label}
              </div>
              <p className="text-sm text-white/85">{c.produces}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Pill><Clock size={12} aria-hidden /> {c.time}</Pill>
                <Pill tone="violet"><Sparkles size={12} aria-hidden /> {c.strength}</Pill>
              </div>
            </button>
          );
        })}
      </div>

      <div>
        <div className="mb-2 text-sm text-white/70">Why?</div>
        <div className="space-y-2">
          {content.justifications.map((j) => (
            <Choice key={j.id} selected={just === j.id} disabled={locked} onClick={() => setJust(j.id)}
              tone={key ? (key.justification === j.id ? "success" : just === j.id ? "danger" : undefined) : undefined}>
              {j.text}
            </Choice>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm text-white/70">Which risks or limitations would you watch for?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {content.risks.map((r) => {
            const on = risks.includes(r.id);
            const valid = key?.validRisks.includes(r.id);
            return (
              <label key={r.id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${key ? (valid ? "border-success/60" : on ? "border-danger/60" : "border-white/10") : on ? "border-cyan bg-cyan/10" : "border-white/15 bg-white/5"}`}>
                <input type="checkbox" className="size-4 accent-cyan" checked={on} disabled={locked}
                  onChange={() => setRisks((x) => (on ? x.filter((y) => y !== r.id) : [...x, r.id]))} />
                {r.text}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1 block text-sm text-white/70">Your own justification (optional)</span>
        <textarea className="input min-h-20" maxLength={280} value={note} disabled={locked} onChange={(e) => setNote(e.target.value)} />
        <span className="text-xs text-white/40">{note.length}/280. The facilitator reads these for quality marks.</span>
      </label>

      {!answer && (
        <button className="btn btn-primary w-full" disabled={!card || !just || disabled}
          onClick={() => card && just && onSubmit({ card, justification: just, risks, note: note.trim() || undefined })}>
          Submit
        </button>
      )}
      {reveal && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm" aria-live="polite">
          <div className="mb-1 font-semibold text-cyan">+{feedback!.points} / 6</div>
          <p className="text-white/85">{reveal.explanation}</p>
          {reveal.whenOther && <p className="mt-2 text-white/70"><strong>When another approach fits:</strong> {reveal.whenOther}</p>}
          {reveal.factors && <div className="mt-2 flex flex-wrap gap-1.5">{reveal.factors.map((f) => <Pill key={f} tone="cyan">{f}</Pill>)}</div>}
        </div>
      )}
    </div>
  );
}
