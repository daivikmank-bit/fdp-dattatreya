"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Plus, FlaskConical } from "lucide-react";
import { api, useLive } from "@/lib/client/hooks";
import { Empty, GlassCard, Pill, Skeleton } from "@/components/game/ui";

type Ev = { id: string; code: string; name: string; status: string; current_round: number; is_demo: boolean; created_at: string; teams: { count: number }[] };

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "text-mute border-line-hi" },
  lobby: { label: "Lobby open", cls: "text-cyan border-cyan/60" },
  running: { label: "Live", cls: "text-success border-success/60" },
  paused: { label: "Paused", cls: "text-amber border-amber/60" },
  finished: { label: "Finished", cls: "text-mute border-line" },
};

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

  const events = data?.events ?? [];
  const live = events.filter((e) => e.status === "running" || e.status === "paused" || e.status === "lobby");
  const stats = [
    { k: "Events", v: events.length, c: "text-ink" },
    { k: "Live now", v: live.length, c: "text-success" },
    { k: "Teams (all events)", v: events.reduce((a, e) => a + (e.teams?.[0]?.count ?? 0), 0), c: "text-cyan" },
    { k: "Rehearsals", v: events.filter((e) => e.is_demo).length, c: "text-amber" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="animate-sink">
        <div className="eyebrow">Facilitator station · 500 m</div>
        <h1 className="chroma mt-1 text-5xl uppercase tracking-[0.1em] sm:text-6xl">Control room</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((t, i) => (
          <motion.div key={t.k} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass px-4 py-3">
            <div className="eyebrow text-[0.68rem] text-mute">{t.k}</div>
            {data ? <div className={`mt-1 text-5xl leading-none tabular-nums ${t.c}`}>{t.v}</div> : <Skeleton className="mt-2 h-10 w-16" />}
          </motion.div>
        ))}
      </div>

      <GlassCard hi>
        <div className="absolute -top-[13px] left-6 bg-cyan px-2 text-sm uppercase tracking-[0.22em] text-navy-950">New dive</div>
        <h2 className="text-3xl uppercase tracking-[0.1em]">Create an event</h2>
        <div className="mt-4 flex flex-col gap-3 lg:flex-row">
          <label className="flex-1">
            <span className="sr-only">Event name</span>
            <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="btn btn-primary shrink-0" disabled={busy} onClick={() => create(false)}><Plus size={18} /> Create event</button>
          <button className="btn btn-ghost shrink-0" disabled={busy} onClick={() => create(true)}><FlaskConical size={18} /> Rehearsal</button>
        </div>
        <fieldset className="mt-4">
          <legend className="eyebrow mb-2 text-[0.7rem] text-mute">When teams see the answers</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["instant", "Straight after each answer", "Feedback the moment a team locks in"], ["end_of_round", "Only when I reveal the round", "Keeps the room in suspense"]] as const).map(([v, t, d]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 border-2 px-3 py-2 transition-colors ${revealMode === v ? "border-coral bg-coral/10" : "border-line hover:border-line-hi"}`}>
                <input type="radio" name="reveal" className="mt-1.5" checked={revealMode === v} onChange={() => setRevealMode(v)} />
                <span><span className="block text-lg">{t}</span><span className="block text-sm text-mute">{d}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      </GlassCard>

      <section>
        <div className="mb-3 flex items-center gap-3"><h2 className="eyebrow">Events</h2><span className="dashed-rule flex-1" /></div>
        {error && <p role="alert" className="border-2 border-danger/60 bg-danger/10 px-3 py-2 text-danger">{error.message}</p>}
        {!data && !error && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>
        )}
        {data && !events.length && <GlassCard><Empty>No events yet · create one above</Empty></GlassCard>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e, i) => {
            const st = STATUS[e.status] ?? STATUS.draft;
            const isLive = e.status === "running" || e.status === "paused";
            return (
              <motion.li key={e.id} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}>
                <Link href={`/admin/events/${e.id}`} className={`tile group block h-full p-4 ${isLive ? "!border-success/60 shadow-[0_0_20px_rgba(108,240,164,0.12)]" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-4xl leading-none tracking-[0.18em] text-cyan">{e.code}</span>
                    <span className={`border px-1.5 text-sm uppercase tracking-[0.16em] ${st.cls}`}>{isLive && <span className="mr-1 inline-block size-1.5 animate-blink bg-success align-middle" />}{st.label}</span>
                  </div>
                  <div className="mt-2 truncate text-xl group-hover:text-ink">{e.name}</div>
                  <div className="mt-3 flex items-center gap-2 text-base text-mute">
                    {e.is_demo && <Pill tone="amber">Demo</Pill>}
                    <span>{e.current_round >= 1 && e.current_round <= 5 ? `R${e.current_round} · ${e.current_round * 100}m` : e.status === "finished" ? "Surfaced" : "Surface"}</span>
                    <span className="ml-auto">{e.teams?.[0]?.count ?? 0} team{(e.teams?.[0]?.count ?? 0) === 1 ? "" : "s"}</span>
                  </div>
                  <div className="mt-3 flex gap-1" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`h-1.5 flex-1 ${e.status === "finished" || n < e.current_round ? "bg-cyan/70" : n === e.current_round ? "bg-coral" : "bg-line"}`} />
                    ))}
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
