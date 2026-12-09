"use client";
import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Lightbulb, PauseCircle, Volume2, VolumeX } from "lucide-react";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import type { LeaderboardResponse } from "@/lib/client/types";
import { useEventChannel, useLive, useNow, useServerOffset } from "@/lib/client/hooks";
import { play, setMuted, unlockAudio, useMuted } from "@/lib/client/sounds";
import { GlassCard, Loader, TimerRing } from "./ui";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { FinalCeremony } from "@/components/leaderboard/FinalCeremony";
import { Scene } from "@/components/scene/Scene";
import { Icon } from "@/components/scene/pixel";

export function joinUrl(code: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || (typeof location !== "undefined" ? location.origin : "");
  return `${base}/join/${code}`;
}

const ROUND_ICON: Record<RoundNo, string> = { 1: "eye", 2: "pen", 3: "bug", 4: "hands", 5: "scale" };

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

  if (!data) {
    return (
      <>
        <Scene variant="depth" level={1} gauge={false} />
        <main className="relative z-10 grid flex-1 place-items-center text-3xl text-mute">{error ? <div role="alert" className="glass p-8">{error.message}</div> : <Loader label="Connecting to the dive" />}</main>
      </>
    );
  }

  const ev = data.event;
  const url = joinUrl(code);
  const msLeft = r?.closesAt ? Math.max(0, Date.parse(r.closesAt) - (r.pausedAt ? Date.parse(r.pausedAt) : Math.max(now, Date.parse(r.opensAt!)))) : 0;
  const lobby = ev.currentRound === 0 || ev.status === "draft" || ev.status === "lobby";
  const finished = ev.status === "finished";
  const level = !lobby && !finished && r ? (r.no as number) : 0;

  return (
    <div className="relative flex min-h-dvh flex-col" onPointerDown={unlockAudio}>
      <Scene variant={lobby || finished ? "surface" : "depth"} level={level} crtOver={false} />

      <header className="relative z-20 flex items-center gap-5 pl-10 pr-16 pt-6">
        <span className="bg-navy-900/85 px-4 py-1 text-3xl uppercase tracking-[0.16em]"><span className="chroma">AI Quest</span> <span className="text-cyan">2026</span></span>
        <span className="bg-navy-900/70 px-3 py-1 text-2xl tracking-[0.08em] text-mute">{ev.name}</span>
        {ev.isDemo && <span className="bg-amber px-2 text-xl tracking-[0.2em] text-navy-950">DEMO</span>}
        <span className="ml-auto flex items-center gap-3 bg-navy-900/85 px-4 py-1 text-2xl uppercase tracking-[0.2em] text-mute">
          Join <strong className="text-4xl font-normal tracking-[0.3em] text-cyan">{code}</strong>
        </span>
        <button aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)} className="icon-btn h-12 w-12">{muted ? <VolumeX /> : <Volume2 />}</button>
      </header>

      <main className="relative z-10 flex flex-1 flex-col pb-10 pl-10 pr-16">
        {finished ? (
          <div className="mx-auto w-full max-w-6xl pt-6"><FinalCeremony rows={data.rows} announced={ev.winnersAnnounced} big /></div>
        ) : lobby ? (
          <Lobby code={code} url={url} rows={data.rows} />
        ) : r && (phase === "intro" || phase === "locked") ? (
          <RoundIntroBig n={r.no as RoundNo} />
        ) : phase === "countdown" ? (
          <div className="grid flex-1 place-items-center">
            <div className="text-center">
              <div className="eyebrow text-2xl">Descending to {r!.no * 100} m</div>
              <AnimatePresence mode="popLayout">
                <motion.div key={Math.ceil((Date.parse(r!.opensAt!) - now) / 1000)} initial={{ y: -60, opacity: 0, scale: 1.3 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }}
                  className="chroma-lg text-[22rem] leading-none">{Math.max(1, Math.ceil((Date.parse(r!.opensAt!) - now) / 1000))}</motion.div>
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-1 gap-10 pt-6 xl:grid-cols-[1fr_1.35fr]">
            <div className="flex flex-col items-center justify-center gap-8">
              <div className="text-center">
                <div className="eyebrow text-xl text-coral">Round {r!.no} · {ROUNDS[r!.no as RoundNo].theme} · {r!.no * 100} m</div>
                <h2 className="mt-2 text-6xl uppercase tracking-[0.08em]">{ROUNDS[r!.no as RoundNo].title}</h2>
              </div>
              {phase === "open" || phase === "paused" ? (
                <TimerRing msLeft={msLeft} totalMs={r!.durationS * 1000} size={380} paused={phase === "paused"} />
              ) : (
                <GlassCard className="max-w-2xl p-8 text-center" hi>
                  <Lightbulb className="mx-auto text-amber" size={48} />
                  <div className="eyebrow mt-3 text-xl text-amber">{phase === "revealed" ? "Learning takeaway" : "Time's up"}</div>
                  <p className="mt-3 text-4xl leading-snug">{ROUNDS[r!.no as RoundNo].takeaway}</p>
                </GlassCard>
              )}
              {ev.status === "paused" && <div className="flex animate-blink items-center gap-3 text-4xl uppercase tracking-[0.2em] text-amber"><PauseCircle size={40} /> Paused</div>}
            </div>
            <GlassCard className="self-start p-8">
              <div className="mb-4 flex items-center gap-3"><h3 className="eyebrow text-xl">Live leaderboard</h3><span className="dashed-rule flex-1" /><span className="text-xl text-mute">{data.rows.length} teams</span></div>
              <LeaderboardTable rows={data.rows} big limit={12} />
            </GlassCard>
          </div>
        )}
      </main>
    </div>
  );
}

function Lobby({ code, url, rows }: { code: string; url: string; rows: LeaderboardResponse["rows"] }) {
  return (
    <div className="flex flex-1 flex-col">
      {/* sky half: the title (the surface scene puts the waterline at 42% of the screen) */}
      <div className="flex h-[calc(42vh-5.5rem)] min-h-56 flex-col items-center justify-center text-center">
        <div className="text-2xl uppercase tracking-[0.45em] text-[#0d2a4a]">Human + AI Collaboration Challenge</div>
        <h1 className="mt-2 text-[10rem] uppercase leading-[0.85] tracking-[0.06em] text-white" style={{ textShadow: "-6px 0 0 #ff5d8f, 6px 0 0 #4de3ff, 0 10px 0 rgba(13,42,74,0.25)" }}>
          <span className="inline-block animate-flicker">AI Quest</span>
        </h1>
        <p className="mt-2 text-3xl tracking-[0.18em] text-[#18406a]">Think like a human · Work with AI · Excel together</p>
      </div>

      {/* water half: team roster + QR */}
      <div className="grid flex-1 grid-cols-[1.4fr_1fr] gap-10 pt-12">
        <section className="glass p-8">
          <div className="flex items-baseline gap-4">
            <span className="text-8xl leading-none text-cyan [text-shadow:0_0_24px_rgba(77,227,255,0.5)]">{String(rows.length).padStart(2, "0")}</span>
            <span className="text-3xl uppercase tracking-[0.2em]">team{rows.length === 1 ? "" : "s"} aboard</span>
            <span className="dashed-rule ml-2 flex-1" />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <AnimatePresence>
              {rows.map((t) => (
                <motion.span key={t.teamId} layout initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}
                  className="border-2 border-line-hi bg-navy-950/70 px-4 py-1.5 text-3xl tracking-[0.06em]">{t.name}</motion.span>
              ))}
            </AnimatePresence>
            {!rows.length && <span className="text-2xl text-mute">Waiting for the first team<span className="animate-blink">_</span></span>}
          </div>
        </section>
        <section className="glass panel-hi relative flex flex-col items-center gap-5 p-8">
          <div className="absolute -top-[16px] left-1/2 -translate-x-1/2 bg-cyan px-3 text-xl uppercase tracking-[0.3em] text-navy-950">Scan to dive</div>
          <div className="border-4 border-navy-950 bg-white p-4 shadow-[8px_8px_0_#ff5d8f]"><QRCodeSVG value={url} size={300} level="M" /></div>
          <div className="text-7xl leading-none tracking-[0.3em] text-cyan">{code}</div>
          <div className="text-2xl tracking-[0.06em] text-mute">{url.replace(/^https?:\/\//, "")}</div>
        </section>
      </div>
    </div>
  );
}

function RoundIntroBig({ n }: { n: RoundNo }) {
  const m = ROUNDS[n];
  return (
    <motion.div key={n} initial={{ opacity: 0, y: -40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[auto_1fr] items-center gap-14">
      <div className="text-center">
        <div className="eyebrow text-2xl">Round</div>
        <div className="chroma-lg text-[20rem] leading-[0.85]">{String(n).padStart(2, "0")}</div>
        <div className="text-4xl tracking-[0.3em] text-mute">{n * 100} m</div>
      </div>
      <div className="glass panel-hi relative p-12">
        <div className="absolute -top-[16px] left-10 bg-coral px-3 text-2xl uppercase tracking-[0.25em] text-navy-950">{m.theme}</div>
        <div className="flex items-center gap-6">
          <span className="grid h-24 w-24 shrink-0 place-items-center border-2 border-line-hi bg-navy-950/70"><Icon name={ROUND_ICON[n]} color="#4de3ff" scale={8} /></span>
          <h1 className="text-7xl uppercase leading-none tracking-[0.06em]">{m.title}</h1>
        </div>
        <ul className="mt-10 space-y-4 text-4xl">
          {m.bullets.map((b, i) => (
            <motion.li key={b} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.15 }} className="flex gap-4">
              <span className="text-cyan">▸</span>{b}
            </motion.li>
          ))}
        </ul>
        <div className="mt-10 flex gap-4 text-3xl uppercase tracking-[0.2em]">
          <span className="border-2 border-cyan px-3 text-cyan">{n === 2 ? "90 sec writing" : `${Math.round(m.durationS / 60)} min`}</span>
          <span className="border-2 border-coral px-3 text-coral">20 points</span>
        </div>
      </div>
    </motion.div>
  );
}
