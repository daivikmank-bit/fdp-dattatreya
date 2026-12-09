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
    return <p className="prose-read whitespace-pre-line border-l-4 border-cyan/50 bg-navy-950/50 py-3 pl-4 pr-3 text-[15px] leading-relaxed text-[#dbe6f7] sm:text-base">{content.media.text}</p>;
  }
  if (broken) return <div className="grid h-56 place-items-center border-2 border-dashed border-line bg-navy-950/50 text-sm text-mute">Image not uploaded yet ({content.media.src})</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plain img keeps native pinch-zoom on phones
    <img src={imageUrl(content.media.src)} alt={content.media.alt} onError={() => setBroken(true)}
      className="max-h-[50vh] w-full border-2 border-line bg-navy-950/60 object-contain touch-pinch-zoom" />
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
      <div className="eyebrow text-[0.72rem]">{content.label}</div>
      <R1Media content={content} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {CHOICES.map(({ id, label, icon: Icon }, i) => {
          const isTruth = key && (key.truth === id || key.alsoAccept?.includes(id));
          const tone = key ? (isTruth ? "success" : choice === id ? "danger" : undefined) : undefined;
          return (
            <Choice key={id} selected={choice === id} tone={tone} disabled={locked} onClick={() => setChoice(id)}>
              <span className="flex items-center gap-2 text-xl uppercase tracking-[0.12em]">
                <span className="grid h-7 w-7 place-items-center border border-line-hi text-base text-mute">{String.fromCharCode(65 + i)}</span>
                <Icon size={18} aria-hidden /> {label}
                {tone === "success" && <Check size={16} className="ml-auto" aria-label="correct" />}
                {tone === "danger" && <X size={16} className="ml-auto" aria-label="wrong" />}
              </span>
            </Choice>
          );
        })}
      </div>
      <div>
        <div className="eyebrow mb-3 text-[0.72rem] text-mute">How confident are you?</div>
        <div className="flex gap-2">
          {CONF.map((c) => (
            <button key={c.id} type="button" disabled={locked} aria-pressed={conf === c.id} onClick={() => setConf(c.id)}
              className={`min-h-[46px] flex-1 border-2 px-3 text-lg uppercase tracking-[0.14em] transition-colors ${conf === c.id ? "border-coral bg-coral/10 text-coral" : "border-line bg-navy-900/80 text-mute hover:border-cyan hover:text-ink"}`}>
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
        <div className="border-2 border-line bg-navy-950/60 p-4" aria-live="polite">
          <div className={`mb-1 text-2xl uppercase tracking-[0.12em] ${feedback!.points > 0 ? "text-success" : "text-danger"}`}>
            {feedback!.points > 0 ? `Correct, +${feedback!.points}` : `It was ${key?.truth === "human" ? "Human" : "AI"}`}
          </div>
          <p className="prose-read text-sm leading-relaxed text-[#c6d4ea]">{reveal.explanation}</p>
          {reveal.source && <p className="prose-read mt-2 text-xs text-mute">Source: {reveal.source}</p>}
        </div>
      )}
    </div>
  );
}
