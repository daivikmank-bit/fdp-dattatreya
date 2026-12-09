"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function JoinCodeForm() {
  const [code, setCode] = useState("");
  const router = useRouter();
  const valid = /^[A-Z0-9]{6}$/.test(code);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (valid) router.push(`/join/${code}`); }}>
      <label htmlFor="code" className="block text-left text-sm font-medium text-white/70">Event code</label>
      <input id="code" className="input text-center font-display text-2xl tracking-[0.4em] uppercase" maxLength={6} autoComplete="off"
        value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="AQ7K2M" />
      <button className="btn btn-primary w-full" disabled={!valid}>Join a game</button>
    </form>
  );
}
