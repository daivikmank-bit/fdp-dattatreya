"use client";
import { useState } from "react";
import { Bot, Check, HelpCircle, User, X } from "lucide-react";
import type { R1Answer, R1Content, R1Key, Reveal } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import { Choice } from "@/components/game/ui";

const CHOICES = [
  { id: "human", label: "Human", icon: User },
  { id: "ai", label: "AI", icon: Bot },
  { id: "cannot", label: "Cannot determine", icon: HelpCircle },
] as const;
const CONF = [
  { id: "low", label: "Not sure" },
  { id: "mid", label: "Somewhat" },
  { id: "high", label: "Very" },
] as const;

export function imageUrl(src: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/round1/${src}`;
}

export function R1Media({ content }: { content: R1Content }) {
  const [broken, setBroken] = useState(false);
  if (content.media.type === "text") {
    return <p className="whitespace-pre-line text-[15px] leading-relaxed text-white/90 sm:text-base">{content.media.text}</p>;
  }
  if (broken) return <div className="grid h-56 place-items-center rounded-xl bg-white/5 text-sm text-white/50">Image not uploaded yet ({content.media.src})</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plain img keeps native pinch-zoom on phones
    <img src={imageUrl(content.media.src)} alt={content.media.alt} onError={() => setBroken(true)}
      className="max-h-[50vh] w-full rounded-xl object-contain touch-pinch-zoom" />
  );
}

export function Round1Question({
  content, answer, feedback, disabled, onSubmit,
}: { content: R1Content; answer?: R1Answer | null; feedback?: Feedback | null; disabled: boolean; onSubmit: (a: R1Answer) => void }) {
  const [choice, setChoice] = useState<R1Answer["choice"] | null>(answer?.choice ?? null);
  const [conf, setConf] = useState<R1Answer["confidence"] | null>(answer?.confidence ?? null);
  const locked = !!answer || disabled;
  const key = feedback?.key as R1Key | undefined;
  const reveal = feedback?.reveal as Reveal | undefined;

  return (
    <div className="space-y-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-cyan">{content.label}</div>
      <R1Media content={content} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {CHOICES.map(({ id, label, icon: Icon }, i) => {
          const isTruth = key && (key.truth === id || key.alsoAccept?.includes(id));
          const tone = key ? (isTruth ? "success" : choice === id ? "danger" : undefined) : undefined;
          return (
            <Choice key={id} selected={choice === id} tone={tone} disabled={locked} onClick={() => setChoice(id)}>
              <span className="flex items-center gap-2 font-semibold">
                <span className="text-white/50">{String.fromCharCode(65 + i)}</span>
                <Icon size={18} aria-hidden /> {label}
                {tone === "success" && <Check size={16} className="ml-auto" aria-label="correct" />}
                {tone === "danger" && <X size={16} className="ml-auto" aria-label="wrong" />}
              </span>
            </Choice>
          );
        })}
      </div>
      <div>
        <div className="mb-2 text-sm text-white/70">How confident are you?</div>
        <div className="flex gap-2">
          {CONF.map((c) => (
            <button key={c.id} type="button" disabled={locked} aria-pressed={conf === c.id} onClick={() => setConf(c.id)}
              className={`min-h-[44px] flex-1 rounded-full border px-3 text-sm font-medium ${conf === c.id ? "border-violet bg-violet/30" : "border-white/15 bg-white/5"}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {!answer && (
        <button className="btn btn-primary w-full" disabled={!choice || !conf || disabled} onClick={() => choice && conf && onSubmit({ choice, confidence: conf })}>
          Lock in answer
        </button>
      )}
      {reveal && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm" aria-live="polite">
          <div className={`mb-1 font-semibold ${feedback!.points > 0 ? "text-success" : "text-danger"}`}>
            {feedback!.points > 0 ? `Correct, +${feedback!.points}` : `It was ${key?.truth === "human" ? "Human" : "AI"}`}
          </div>
          <p className="text-white/80">{reveal.explanation}</p>
          {reveal.source && <p className="mt-1 text-xs text-white/50">Source: {reveal.source}</p>}
        </div>
      )}
    </div>
  );
}
