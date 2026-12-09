"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Play } from "lucide-react";
import { api } from "@/lib/client/hooks";
import { Logo } from "./ui";

export function DemoStart() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { code } = await api<{ code: string }>("/api/demo", { method: "POST", json: { name } });
      router.push(`/play/${code}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <main className="grid flex-1 place-items-center p-6">
      <div className="glass w-full max-w-sm space-y-5 p-6 text-center">
        <Logo small />
        <div>
          <h1 className="font-display text-2xl font-bold">Try the demo</h1>
          <p className="mt-1 text-sm text-white/70">Play all 5 rounds against 8 bot teams. You control the pace: no facilitator needed.</p>
        </div>
        <div className="flex justify-center gap-1 text-cyan">{Array.from({ length: 8 }, (_, i) => <Bot key={i} size={18} aria-hidden />)}</div>
        <label className="block text-left">
          <span className="mb-1 block text-sm text-white/70">Your team name</span>
          <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Curious Cats" />
        </label>
        <button className="btn btn-primary w-full" disabled={busy || name.trim().length < 3} onClick={start}>
          <Play size={18} /> {busy ? "Setting up…" : "Start demo"}
        </button>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </main>
  );
}
