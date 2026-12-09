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
        <div className="eyebrow text-[0.72rem]">Scenario</div>
        <h3 className="text-3xl uppercase leading-tight tracking-[0.06em]">{content.scenario}</h3>
        <p className="prose-read mt-2 text-sm leading-relaxed text-[#c6d4ea]">{content.brief}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {content.cards.map((c) => {
          const Icon = ICON[c.id];
          const tone = key ? (key.card === c.id ? "border-success bg-success/10" : card === c.id ? "border-danger bg-danger/10" : "border-line") : card === c.id ? "border-coral bg-coral/10" : "border-line bg-navy-900/80 hover:border-cyan";
          return (
            <button key={c.id} type="button" disabled={locked} aria-pressed={card === c.id} onClick={() => setCard(c.id)}
              className={`border-2 p-4 text-left transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 ${tone}`}>
              <div className="mb-2 flex items-center gap-2 text-xl uppercase tracking-[0.1em]">
                <span className="grid h-7 w-7 place-items-center border border-line-hi text-base text-mute">{c.id}</span><Icon size={18} aria-hidden /> {c.label}
              </div>
              <p className="prose-read text-sm leading-relaxed text-[#c6d4ea]">{c.produces}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Pill><Clock size={12} aria-hidden /> {c.time}</Pill>
                <Pill tone="violet"><Sparkles size={12} aria-hidden /> {c.strength}</Pill>
              </div>
            </button>
          );
        })}
      </div>

      <div>
        <div className="eyebrow mb-3 text-[0.72rem] text-mute">Why?</div>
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
        <legend className="eyebrow mb-3 text-[0.72rem] text-mute">Which risks or limitations would you watch for?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {content.risks.map((r) => {
            const on = risks.includes(r.id);
            const valid = key?.validRisks.includes(r.id);
            return (
              <label key={r.id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 border-2 px-3 py-2 text-lg ${key ? (valid ? "border-success/60" : on ? "border-danger/60" : "border-line") : on ? "border-coral bg-coral/10" : "border-line bg-navy-900/80 hover:border-cyan"}`}>
                <input type="checkbox" className="size-4 accent-cyan" checked={on} disabled={locked}
                  onChange={() => setRisks((x) => (on ? x.filter((y) => y !== r.id) : [...x, r.id]))} />
                {r.text}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="block">
        <span className="eyebrow mb-2 block text-[0.72rem] text-mute">Your own justification (optional)</span>
        <textarea className="input min-h-20" maxLength={280} value={note} disabled={locked} onChange={(e) => setNote(e.target.value)} />
        <span className="text-sm text-mute">{note.length}/280. The facilitator reads these for quality marks.</span>
      </label>

      {!answer && (
        <button className="btn btn-primary w-full" disabled={!card || !just || disabled}
          onClick={() => card && just && onSubmit({ card, justification: just, risks, note: note.trim() || undefined })}>
          Submit
        </button>
      )}
      {reveal && (
        <div className="border-2 border-line bg-navy-950/60 p-4" aria-live="polite">
          <div className="mb-1 text-2xl text-cyan">+{feedback!.points} / 6</div>
          <p className="prose-read text-sm leading-relaxed text-[#c6d4ea]">{reveal.explanation}</p>
          {reveal.whenOther && <p className="prose-read mt-2 text-sm text-mute"><strong>When another approach fits:</strong> {reveal.whenOther}</p>}
          {reveal.factors && <div className="mt-2 flex flex-wrap gap-1.5">{reveal.factors.map((f) => <Pill key={f} tone="cyan">{f}</Pill>)}</div>}
        </div>
      )}
    </div>
  );
}
