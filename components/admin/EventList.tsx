"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, FlaskConical } from "lucide-react";
import { api, useLive } from "@/lib/client/hooks";
import { GlassCard, Pill } from "@/components/game/ui";

type Ev = { id: string; code: string; name: string; status: string; current_round: number; is_demo: boolean; created_at: string; teams: { count: number }[] };

export function EventList() {
  const { data, refresh, error } = useLive<{ events: Ev[] }>("/api/admin/events");
  const [name, setName] = useState("AI Quest 2026");
  const [busy, setBusy] = useState(false);
  const [revealMode, setRevealMode] = useState<"instant" | "end_of_round">("instant");
  const router = useRouter();
  const create = async (isDemo: boolean) => {
    setBusy(true);
    try {
      const r = await api<{ event: Ev }>("/api/admin/events", { method: "POST", json: { name: isDemo ? `${name} (rehearsal)` : name, isDemo, revealMode } });
      router.push(`/admin/events/${r.event.id}`);
    } finally {
      setBusy(false);
      void refresh();
    }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <GlassCard>
        <h1 className="mb-3 font-display text-2xl font-bold">Create an event</h1>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-primary shrink-0" disabled={busy} onClick={() => create(false)}><Plus size={18} /> Create event</button>
          <button className="btn btn-ghost shrink-0" disabled={busy} onClick={() => create(true)}><FlaskConical size={18} /> Demo event</button>
        </div>
        <fieldset className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <legend className="sr-only">When teams see the answers</legend>
          <span className="text-white/60">Show answers:</span>
          <label className="flex items-center gap-2">
            <input type="radio" name="reveal" checked={revealMode === "instant"} onChange={() => setRevealMode("instant")} />
            straight after each answer
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="reveal" checked={revealMode === "end_of_round"} onChange={() => setRevealMode("end_of_round")} />
            only when I reveal the round
          </label>
        </fieldset>
      </GlassCard>
      <GlassCard>
        <h2 className="mb-3 font-display text-xl font-semibold">Events</h2>
        {error && <p className="text-danger">{error.message}</p>}
        <ul className="divide-y divide-white/5">
          {(data?.events ?? []).map((e) => (
            <li key={e.id}>
              <Link href={`/admin/events/${e.id}`} className="flex items-center gap-3 py-3 hover:bg-white/5">
                <span className="font-display font-bold tracking-widest text-cyan">{e.code}</span>
                <span className="flex-1 truncate">{e.name}</span>
                {e.is_demo && <Pill tone="amber">DEMO</Pill>}
                <Pill>{e.status}{e.current_round >= 1 && e.current_round <= 5 ? ` · R${e.current_round}` : ""}</Pill>
                <span className="w-20 text-right text-sm text-white/50">{e.teams?.[0]?.count ?? 0} teams</span>
              </Link>
            </li>
          ))}
          {data && !data.events.length && <li className="py-4 text-white/50">No events yet.</li>}
        </ul>
      </GlassCard>
    </div>
  );
}
