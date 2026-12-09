"use client";
import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Lightbulb, PauseCircle, Volume2, VolumeX } from "lucide-react";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import type { LeaderboardResponse } from "@/lib/client/types";
import { useEventChannel, useLive, useNow, useServerOffset } from "@/lib/client/hooks";
import { play, setMuted, unlockAudio, useMuted } from "@/lib/client/sounds";
import { GlassCard, Logo, TimerRing } from "./ui";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { FinalCeremony } from "@/components/leaderboard/FinalCeremony";

export function joinUrl(code: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || (typeof location !== "undefined" ? location.origin : "");
  return `${base}/join/${code}`;
}

export function Projector({ code }: { code: string }) {
  const offset = useServerOffset();
  const now = useNow(offset);
  const { data, error, refresh } = useLive<LeaderboardResponse>(`/api/leaderboard?code=${code}`);
  const onChange = useCallback(() => void refresh(), [refresh]);
  useEventChannel(code, onChange, { presenceKey: "screen" });
  const muted = useMuted();
  const lastPhase = useRef<string | null>(null);

  const r = data?.round;
  const phase = !r ? null : r.status !== "open" ? r.status : r.pausedAt ? "paused" : now < Date.parse(r.opensAt!) ? "countdown" : now > Date.parse(r.closesAt!) ? "timeup" : "open";
  useEffect(() => {
    if (phase && phase !== lastPhase.current) {
      if (phase === "open") play("roundStart");
      if (lastPhase.current) void refresh();
      lastPhase.current = phase;
    }
  }, [phase, refresh]);

  if (!data) return <main className="grid flex-1 place-items-center text-2xl text-white/50">{error ? error.message : "Loading…"}</main>;

  const ev = data.event;
  const url = joinUrl(code);
  const msLeft = r?.closesAt ? Math.max(0, Date.parse(r.closesAt) - (r.pausedAt ? Date.parse(r.pausedAt) : Math.max(now, Date.parse(r.opensAt!)))) : 0;

  return (
    <main className="flex flex-1 flex-col p-8" onPointerDown={unlockAudio}>
      <header className="mb-6 flex items-center gap-4">
        <Logo small />
        <span className="text-white/50">{ev.name}</span>
        {ev.isDemo && <span className="rounded bg-amber px-2 py-0.5 text-xs font-black text-navy-950">DEMO</span>}
        <span className="ml-auto text-lg text-white/60">Join: <strong className="font-display tracking-widest text-cyan">{code}</strong></span>
        <button aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)} className="p-2">{muted ? <VolumeX /> : <Volume2 />}</button>
      </header>

      {ev.status === "finished" ? (
        <div className="mx-auto w-full max-w-6xl"><FinalCeremony rows={data.rows} announced={ev.winnersAnnounced} big /></div>
      ) : ev.currentRound === 0 || ev.status === "draft" || ev.status === "lobby" ? (
        <div className="grid flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <div className="text-xl font-semibold uppercase tracking-[0.3em] text-cyan">Human + AI Collaboration Challenge</div>
            <h1 className="mt-2 font-display text-8xl font-black"><span className="text-gradient">AI Quest</span> 2026</h1>
            <p className="mt-4 font-display text-3xl text-white/80">Think Like a Human. Work with AI. Excel Together.</p>
            <p className="mt-10 text-2xl text-white/70">{data.rows.length} team{data.rows.length === 1 ? "" : "s"} joined</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <AnimatePresence>
                {data.rows.map((t) => (
                  <motion.span key={t.teamId} initial={{ scale: 0 }} animate={{ scale: 1 }} className="glass rounded-full px-4 py-1.5 text-lg">{t.name}</motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>
          <div className="glass mx-auto flex flex-col items-center gap-4 p-8">
            <div className="rounded-2xl bg-white p-4"><QRCodeSVG value={url} size={360} level="M" /></div>
            <div className="font-display text-5xl font-black tracking-[0.3em] text-cyan">{code}</div>
            <div className="text-lg text-white/60">{url.replace(/^https?:\/\//, "")}</div>
          </div>
        </div>
      ) : r && (phase === "intro" || phase === "locked") ? (
        <RoundIntroBig n={r.no as RoundNo} />
      ) : phase === "countdown" ? (
        <div className="grid flex-1 place-items-center">
          <motion.div key={Math.ceil((Date.parse(r!.opensAt!) - now) / 1000)} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="font-display text-[16rem] font-black text-gradient">{Math.max(1, Math.ceil((Date.parse(r!.opensAt!) - now) / 1000))}</motion.div>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-8 xl:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div className="text-xl font-semibold uppercase tracking-widest text-fuchsia-300">Round {r!.no} · {ROUNDS[r!.no as RoundNo].theme}</div>
              <h2 className="font-display text-5xl font-black">{ROUNDS[r!.no as RoundNo].title}</h2>
            </div>
            {phase === "open" || phase === "paused" ? (
              <TimerRing msLeft={msLeft} totalMs={r!.durationS * 1000} size={320} paused={phase === "paused"} />
            ) : (
              <GlassCard className="max-w-xl text-center">
                <Lightbulb className="mx-auto text-amber" size={40} />
                <div className="mt-2 text-lg uppercase tracking-widest text-amber">{phase === "revealed" ? "Learning takeaway" : "Time's up"}</div>
                <p className="mt-2 font-display text-3xl font-semibold">{ROUNDS[r!.no as RoundNo].takeaway}</p>
              </GlassCard>
            )}
            {ev.status === "paused" && <div className="flex items-center gap-2 text-3xl text-amber"><PauseCircle size={36} /> Paused</div>}
          </div>
          <GlassCard>
            <h3 className="mb-3 font-display text-2xl font-bold">Live leaderboard</h3>
            <LeaderboardTable rows={data.rows} big limit={12} />
          </GlassCard>
        </div>
      )}
    </main>
  );
}

function RoundIntroBig({ n }: { n: RoundNo }) {
  const m = ROUNDS[n];
  return (
    <motion.div key={n} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="mx-auto grid max-w-5xl flex-1 place-items-center">
      <div className="rounded-[2rem] bg-gradient-to-br from-violet to-fuchsia p-[2px]">
        <div className="rounded-[2rem] bg-navy-950/90 p-14">
          <div className="text-2xl font-semibold uppercase tracking-[0.3em] text-fuchsia-300">Round {n} · {m.theme}</div>
          <h1 className="mt-2 font-display text-8xl font-black">{m.title}</h1>
          <ul className="mt-8 space-y-3 text-3xl">
            {m.bullets.map((b) => <li key={b} className="flex gap-3"><span className="text-cyan">▸</span>{b}</li>)}
          </ul>
          <div className="mt-8 text-2xl text-white/60">{n === 2 ? "90 seconds writing" : `${Math.round(m.durationS / 60)} minutes`} · 20 points</div>
        </div>
      </div>
    </motion.div>
  );
}
