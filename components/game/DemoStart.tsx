"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { api } from "@/lib/client/hooks";
import { Bot } from "./ui";
import { Card, SurfacePage } from "./Shell";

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
    <SurfacePage>
      <Card eyebrow="Practice dive · solo" title="Try the demo" hi>
        <p className="text-lg leading-snug text-mute">Play all 5 rounds against 8 bot teams. You control the pace: no facilitator needed.</p>
        <div className="my-6 grid grid-cols-8 gap-1" aria-hidden>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="grid aspect-square place-items-center border border-line bg-navy-950/60">
              <Bot scale={2} className="animate-bob" />
            </div>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (!busy && name.trim().length >= 3) void start(); }}>
          <label className="block">
            <span className="eyebrow mb-2 block text-[0.72rem]">Your team name</span>
            <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Curious Cats" />
          </label>
          <button className="btn btn-primary mt-5 w-full text-xl" disabled={busy || name.trim().length < 3}>
            <Play size={18} /> {busy ? "Setting up…" : "Start demo"}
          </button>
        </form>
        {err && <p role="alert" className="mt-4 border-2 border-danger/60 bg-danger/10 px-3 py-2 text-center text-danger">{err}</p>}
      </Card>
    </SurfacePage>
  );
}
