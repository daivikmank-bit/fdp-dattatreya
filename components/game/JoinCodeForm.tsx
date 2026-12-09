"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Event-code entry: six square cells over one input, then the big "descent" button. */
export function JoinCodeForm() {
  const [code, setCode] = useState("");
  const router = useRouter();
  const valid = /^[A-Z0-9]{6}$/.test(code);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) router.push(`/join/${code}`); }}>
      <label htmlFor="code" className="eyebrow block text-left">Event code</label>
      <div className="relative">
        <input id="code" className="input h-16 text-center text-4xl uppercase tracking-[0.55em] sm:text-5xl" maxLength={6} autoComplete="off" spellCheck={false}
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="AQ7K2M" aria-describedby="code-help" />
      </div>
      <p id="code-help" className="text-left text-sm text-mute">Six letters and numbers, shown on the projector.</p>
      <button className="btn btn-primary h-16 w-full text-xl tracking-[0.18em] sm:text-2xl sm:tracking-[0.3em]" disabled={!valid}>
        <span aria-hidden>▼</span> Join the dive <span aria-hidden>▼</span>
      </button>
    </form>
  );
}
