"use client";
import { useState } from "react";
import { Swords } from "lucide-react";
import type { TiebreakContent } from "@/lib/content/types";
import { api } from "@/lib/client/hooks";
import { Choice, Overlay, TimerRing } from "./ui";

type Tb = { id: string; opensAt: string; closesAt: string; content: TiebreakContent; answered: boolean };

export function TiebreakPanel({ tb, now, onDone }: { tb: Tb; now: number; onDone: () => void }) {
  const [value, setValue] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [sent, setSent] = useState(tb.answered);
  const [err, setErr] = useState<string | null>(null);
  const opens = Date.parse(tb.opensAt);
  const closes = Date.parse(tb.closesAt);
  const left = Math.max(0, closes - Math.max(now, opens));
  const over = now > closes;
  const c = tb.content;

  const send = async () => {
    try {
      await api("/api/play/tiebreak", {
        method: "POST",
        json: { tiebreakId: tb.id, answer: c.mode === "number" ? { value: Number(value) } : { choice } },
      });
      setSent(true);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Overlay>
      <div className="glass panel-hi relative w-full max-w-lg space-y-4 p-6">
        <div className="absolute -top-[13px] left-6 bg-amber px-2 text-sm uppercase tracking-[0.22em] text-navy-950">Sudden death</div>
        <div className="flex items-center gap-3">
          <Swords className="text-amber" aria-hidden />
          <h2 className="chroma flex-1 text-4xl uppercase tracking-[0.1em]">Tie-breaker!</h2>
          <TimerRing msLeft={now < opens ? 30_000 : left} totalMs={closes - opens} size={60} />
        </div>
        {now < opens ? (
          <p className="text-center text-2xl uppercase tracking-[0.3em] text-cyan">Get ready<span className="animate-blink">_</span></p>
        ) : sent ? (
          <p className="text-center text-xl text-success">Answer locked. Waiting for the result…</p>
        ) : over ? (
          <p className="text-center text-2xl uppercase tracking-[0.2em] text-danger">Time&apos;s up</p>
        ) : (
          <>
            <p className="prose-read text-base leading-relaxed">{c.question}</p>
            {c.mode === "number" ? (
              <input className="input text-2xl" inputMode="numeric" value={value} placeholder={c.unit ?? "Your answer"}
                onChange={(e) => setValue(e.target.value.replace(/[^\d.-]/g, ""))} autoFocus />
            ) : (
              <div className="space-y-2">
                {c.options.map((o) => <Choice key={o.id} selected={choice === o.id} onClick={() => setChoice(o.id)}>{o.text}</Choice>)}
              </div>
            )}
            {err && <p role="alert" className="text-danger">{err}</p>}
            <button className="btn btn-primary w-full" disabled={c.mode === "number" ? value === "" || isNaN(Number(value)) : !choice} onClick={send}>
              ▼ Lock in ▼
            </button>
          </>
        )}
      </div>
    </Overlay>
  );
}
