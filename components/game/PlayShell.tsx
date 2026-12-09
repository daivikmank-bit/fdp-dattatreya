"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Lightbulb, LogOut, PauseCircle, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { ROUNDS, type QuestionContent, type R1Answer, type RoundNo } from "@/lib/content/types";
import type { Feedback } from "@/lib/engine/play";
import type { LeaderboardResponse, PlayState } from "@/lib/client/types";
import { api, useEventChannel, useLive, useNow, useServerOffset } from "@/lib/client/hooks";
import { play, setMuted, unlockAudio, useMuted } from "@/lib/client/sounds";
import { GlassCard, Loader, Overlay, Pill, ProgressDots, ScoreCounter, TimerRing, Bot } from "./ui";
import { Scene } from "@/components/scene/Scene";
import { Icon } from "@/components/scene/pixel";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { FinalCeremony } from "@/components/leaderboard/FinalCeremony";
import { Round1Question } from "@/components/rounds/Round1HumanOrAI";
import { Round2Question } from "@/components/rounds/Round2PromptBattle";
import { Round3Question } from "@/components/rounds/Round3CatchTheAI";
import { Round4Question } from "@/components/rounds/Round4Collab";
import { Round5Question } from "@/components/rounds/Round5EthicsCourt";
import { TiebreakPanel } from "./TiebreakPanel";

/* eslint-disable @typescript-eslint/no-explicit-any */

export function PlayShell({ code }: { code: string }) {
  const router = useRouter();
  const offset = useServerOffset();
  const now = useNow(offset);
  const state = useLive<PlayState>("/api/play/state");
  const board = useLive<LeaderboardResponse>(`/api/leaderboard?code=${code}`);
  const muted = useMuted();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (state.error?.status === 401) router.replace(`/join/${code}`);
  }, [state.error, code, router]);

  const { refresh: refreshState } = state;
  const { refresh: refreshBoard } = board;
  const onChange = useCallback(
    (scope: string) => {
      if (scope !== "leaderboard") void refreshState();
      void refreshBoard();
    },
    [refreshState, refreshBoard],
  );
  const s = state.data;
  const { connected } = useEventChannel(s ? code : null, onChange, { presenceKey: s ? `team:${s.team.id}` : undefined });

  // Refetch when a countdown ends or time runs out (no server push for those moments).
  const phaseRef = useRef<string | null>(null);
  const round = s?.round ?? null;
  const localPhase = useMemo(() => {
    if (!round) return null;
    if (round.status !== "open") return round.status;
    if (round.pausedAt) return "paused";
    if (now < Date.parse(round.opensAt!)) return "countdown";
    if (now > Date.parse(round.closesAt!)) return "timeup";
    return "open";
  }, [round, now]);
  useEffect(() => {
    if (phaseRef.current && localPhase && phaseRef.current !== localPhase) {
      if (localPhase === "open") play("roundStart");
      void refreshState();
    }
    phaseRef.current = localPhase;
  }, [localPhase, refreshState]);

  const msLeft = round?.closesAt
    ? Math.max(0, Date.parse(round.closesAt) - (round.pausedAt ? Date.parse(round.pausedAt) : Math.max(now, Date.parse(round.opensAt!))))
    : (round?.durationS ?? 0) * 1000;
  const secLeft = Math.ceil(msLeft / 1000);
  const lastTick = useRef(-1);
  useEffect(() => {
    if (localPhase === "open" && secLeft <= 5 && secLeft > 0 && secLeft !== lastTick.current) {
      lastTick.current = secLeft;
      play("tick");
    }
  }, [secLeft, localPhase]);

  const submit = useCallback(
    async (questionId: string, answer: unknown) => {
      try {
        const res = await api<{ feedback?: Feedback; locked?: boolean }>("/api/play/submit", { method: "POST", json: { questionId, answer } });
        if (res.feedback) play(res.feedback.points > 0 ? "correct" : "wrong");
        state.setData((d) =>
          d ? { ...d, answers: { ...d.answers, [questionId]: { answer, submittedAt: new Date().toISOString(), feedback: res.feedback ?? null } } } : d,
        );
      } catch (e) {
        setToast((e as Error).message);
        setTimeout(() => setToast(null), 3000);
      }
      void refreshState();
    },
    [state, refreshState],
  );

  if (!s) {
    return (
      <>
        <Scene variant="depth" level={1} gauge={false} />
        <main className="relative z-10 grid flex-1 place-items-center p-6 text-mute">
          {state.error && state.error.status !== 401
            ? <div role="alert" className="glass max-w-sm p-6 text-center text-lg">Couldn&apos;t load: {state.error.message}</div>
            : <Loader label="Descending" />}
        </main>
      </>
    );
  }

  const ev = s.event;
  const total = s.roundScores.reduce((a, b) => a + b, 0);

  const inRound = ev.status !== "finished" && ev.currentRound >= 1 && ev.currentRound <= 5 && ev.status !== "draft" && ev.status !== "lobby";

  return (
    <div className="relative flex min-h-dvh flex-col" onPointerDown={unlockAudio}>
      {/* lobby and the finale happen at the surface; each round dives a level deeper */}
      <Scene variant={inRound ? "depth" : "surface"} level={inRound ? ev.currentRound : 0} />

      <header className="sticky top-0 z-40 border-b-2 border-line bg-navy-950/85">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
          <span className="shrink-0 whitespace-nowrap text-xl uppercase tracking-[0.12em]"><span className="chroma"><span className="sm:hidden">AQ</span><span className="hidden sm:inline">AI Quest</span></span></span>
          <span className="min-w-0 truncate border-l-2 border-line pl-2 text-lg text-mute">{s.team.name}</span>
          {ev.isDemo && <span className="shrink-0 bg-amber px-1 text-sm tracking-[0.1em] text-navy-950">DEMO</span>}
          <span className="ml-auto shrink-0 whitespace-nowrap border-2 border-cyan/60 bg-navy-900 px-1.5 text-xl tracking-[0.06em] text-cyan" aria-label={`Total score ${total}`}><ScoreCounter value={total} /><span className="ml-1 text-sm text-mute">PTS</span></span>
          <span className="grid h-9 w-6 shrink-0 place-items-center" title={connected ? "Live" : "Reconnecting… (polling)"}>
            {connected ? <Wifi size={16} className="text-success" aria-label="Live" /> : <WifiOff size={16} className="animate-blink text-amber" aria-label="Reconnecting" />}
          </span>
          <button className="icon-btn h-9 w-9 shrink-0" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 p-4 sm:p-6">
        {ev.status === "finished" ? (
          <FinalCeremony rows={board.data?.rows ?? []} announced={ev.winnersAnnounced} myTeamId={s.team.id} />
        ) : ev.status === "draft" || ev.status === "lobby" || ev.currentRound === 0 ? (
          <Lobby name={s.team.name} code={code} />
        ) : (
          <RoundView key={ev.currentRound} s={s} phase={localPhase ?? "locked"} msLeft={msLeft} now={now} onSubmit={submit} board={board.data} />
        )}
      </main>

      {s.tiebreak && <TiebreakPanel tb={s.tiebreak as any} now={now} onDone={refreshState} />}
      {ev.status === "paused" && ev.currentRound <= 5 && (
        <Overlay>
          <div className="glass panel-hi p-8 text-center">
            <PauseCircle size={56} className="mx-auto text-amber" />
            <div className="chroma mt-3 text-4xl uppercase tracking-[0.14em]">Paused</div>
            <div className="mt-1 text-lg tracking-[0.12em] text-mute">The facilitator has paused the clock. Hold your breath.</div>
          </div>
        </Overlay>
      )}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} role="alert"
            className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md border-2 border-danger bg-[#3a0c18] px-4 py-3 text-center text-lg tracking-[0.06em] text-[#ffd5db] shadow-[6px_6px_0_rgba(2,5,12,0.7)]">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Lobby({ name, code }: { name: string; code: string }) {
  const muted = useMuted();
  const router = useRouter();
  return (
    <div className="space-y-6 pt-[6vh] text-center">
      <motion.div initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} className="glass panel-hi relative p-6 sm:p-8">
        <div className="absolute -top-[13px] left-1/2 -translate-x-1/2 bg-cyan px-2 text-sm uppercase tracking-[0.22em] text-navy-950">You&apos;re aboard</div>
        <Bot scale={5} className="mx-auto animate-bob" />
        <div className="chroma mt-4 break-words text-5xl uppercase tracking-[0.1em]">{name}</div>
        <p className="mt-3 text-xl text-mute">Waiting at the surface for the facilitator to start the dive.</p>
        <div className="mt-4 inline-flex items-center gap-2 border-2 border-line px-3 py-1 text-lg tracking-[0.3em] text-mute">EVENT <span className="text-cyan">{code}</span></div>
        <div className="mt-5 flex justify-center gap-1" aria-hidden>
          {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 animate-blink bg-cyan" style={{ animationDelay: `${i * 0.25}s` }} />)}
        </div>
      </motion.div>
      <button className="btn btn-ghost" onClick={() => { unlockAudio(); setMuted(false); play("correct"); }}>
        <Volume2 size={18} /> {muted ? "Sound muted · tap to enable" : "Tap to enable sound"}
      </button>
      <form action="/api/teams/leave" method="post" onSubmit={async (e) => { e.preventDefault(); await api("/api/teams/leave", { method: "POST" }); router.replace(`/join/${code}`); }}>
        <button className="inline-flex items-center gap-1 text-sm uppercase tracking-[0.16em] text-mute underline decoration-dotted underline-offset-4 hover:text-ink"><LogOut size={12} /> Not your team? Leave on this device</button>
      </form>
    </div>
  );
}

function RoundView({
  s, phase, msLeft, now, onSubmit, board,
}: { s: PlayState; phase: string; msLeft: number; now: number; onSubmit: (qid: string, a: unknown) => Promise<void>; board: LeaderboardResponse | null }) {
  const n = s.event.currentRound as RoundNo;
  const meta = ROUNDS[n];
  const r = s.round!;
  const qs = s.questions;
  // Start at the first unanswered question (RoundView remounts per round via its key).
  const [idx, setIdx] = useState(() => Math.max(0, qs.findIndex((q) => !s.answers[q.id]?.answer)));
  const [showSummary, setShowSummary] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const completedSent = useRef<number | null>(null);
  const answeredIdx = new Set(qs.map((q, i) => (s.answers[q.id]?.answer ? i : -1)).filter((i) => i >= 0));
  const allAnswered = qs.length > 0 && answeredIdx.size === qs.length;
  const done = s.completedRounds.includes(n);

  // Mark the round complete once everything is answered (or time is up).
  useEffect(() => {
    if (done || completedSent.current === n) return;
    if (allAnswered || ((phase === "timeup" || phase === "closed" || phase === "revealed") && answeredIdx.size > 0)) {
      completedSent.current = n;
      void api("/api/play/complete-round", { method: "POST", json: { roundNo: n } }).catch(() => (completedSent.current = null));
    }
  }, [allAnswered, phase, done, n, answeredIdx.size]);

  if (phase === "locked" || phase === "intro") return <RoundIntro n={n} solo={s.event.soloDemo} />;
  if (phase === "countdown") return <Countdown msToOpen={Date.parse(r.opensAt!) - now} />;

  const playing = phase === "open" || phase === "paused";
  const revealed = phase === "revealed";
  const roundScore = s.roundScores[n - 1];

  const complete = (allAnswered && (showSummary || !playing)) || (!playing && !revealed && !allAnswered);
  if (complete && !reviewing) {
    return (
      <RoundComplete s={s} n={n} score={roundScore} board={board} timeUp={!allAnswered}
        onReview={() => { setReviewing(true); setShowSummary(false); setIdx(0); }} />
    );
  }

  const q = qs[idx];
  if (!q) return <GlassCard>No questions in this round.</GlassCard>;
  const entry = s.answers[q.id];
  const disabled = !playing || phase === "paused";
  const content = q.content as QuestionContent;
  const common = { answer: (entry?.answer as any) ?? null, feedback: entry?.feedback ?? null, disabled, onSubmit: (a: unknown) => onSubmit(q.id, a) };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="eyebrow text-[0.72rem] text-coral">Round {n} · {meta.theme} · {n * 100}m</div>
          <h2 className="text-2xl uppercase leading-tight tracking-[0.06em] sm:text-3xl">{meta.title}</h2>
          <div className="mt-2 flex items-center gap-3"><ProgressDots total={qs.length} current={idx} done={answeredIdx} /><span className="text-base tracking-[0.14em] text-mute">{idx + 1}/{qs.length}</span></div>
        </div>
        {revealed ? <Pill tone="violet">Revealed</Pill> : <TimerRing msLeft={msLeft} totalMs={r.durationS * 1000} paused={phase === "paused"} size={84} />}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
          <GlassCard>
            {content.kind === "human_or_ai" && <Round1Question key={q.id} content={content} {...common} />}
            {content.kind === "prompt" && <Round2Question key={q.id} qid={q.id} content={content} msLeft={msLeft} {...common} />}
            {content.kind === "catch_error" && <Round3Question key={q.id} content={content} {...common} />}
            {content.kind === "collab" && <Round4Question key={q.id} content={content} {...common} />}
            {content.kind === "ethics" && <Round5Question key={q.id} content={content} {...common} />}
          </GlassCard>
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-2">
        <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ChevronLeft size={18} /> Back</button>
        {allAnswered || (reviewing && idx >= qs.length - 1) ? (
          <button className="btn btn-primary" onClick={() => { setShowSummary(true); setReviewing(false); }}>{reviewing ? "Back to summary" : "Finish round"}</button>
        ) : (
          <button className="btn btn-ghost" disabled={idx >= qs.length - 1} onClick={() => setIdx(idx + 1)}>Next <ChevronRight size={18} /></button>
        )}
      </div>
    </div>
  );
}

const ROUND_ICON: Record<RoundNo, string> = { 1: "eye", 2: "pen", 3: "bug", 4: "hands", 5: "scale" };

function RoundIntro({ n, solo }: { n: RoundNo; solo: boolean }) {
  const m = ROUNDS[n];
  const [busy, setBusy] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="space-y-5 pt-4">
      <div className="text-center">
        <div className="eyebrow">Descending to {n * 100} m</div>
        <div className="chroma-lg mt-2 text-[7rem] leading-none sm:text-[9rem]" aria-hidden>{String(n).padStart(2, "0")}</div>
      </div>
      <div className="glass panel-hi relative p-6 sm:p-8">
        <div className="absolute -top-[13px] left-6 bg-coral px-2 text-sm uppercase tracking-[0.22em] text-navy-950">Round {n} · {m.theme}</div>
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center border-2 border-line-hi bg-navy-950/70"><Icon name={ROUND_ICON[n]} color="#4de3ff" scale={4} /></span>
          <h1 className="text-4xl uppercase leading-none tracking-[0.08em] sm:text-5xl">{m.title}</h1>
        </div>
        <ul className="mt-6 space-y-3">
          {m.bullets.map((b, i) => (
            <motion.li key={b} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.1 }} className="flex gap-3 text-xl leading-snug">
              <span className="text-cyan" aria-hidden>▸</span>{b}
            </motion.li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-2">
          <Pill tone="cyan">{n === 2 ? "90 s writing" : `${Math.round(m.durationS / 60)} min`}</Pill>
          <Pill tone="violet">20 points</Pill>
          <Pill>Badge · {m.badge}</Pill>
        </div>
      </div>
      {solo ? (
        <button className="btn btn-primary h-16 w-full text-xl tracking-[0.18em] sm:text-2xl sm:tracking-[0.3em]" disabled={busy}
          onClick={async () => { setBusy(true); await api("/api/demo/advance", { method: "POST", json: { action: "start" } }).catch(() => setBusy(false)); }}>
          ▼ Start round {n} ▼
        </button>
      ) : (
        <p className="text-center text-lg uppercase tracking-[0.2em] text-mute">Get ready<span className="animate-blink">_</span> the facilitator will start the timer</p>
      )}
    </motion.div>
  );
}

function Countdown({ msToOpen }: { msToOpen: number }) {
  const n = Math.max(1, Math.ceil(msToOpen / 1000));
  return (
    <div className="grid place-items-center pt-24" aria-live="assertive">
      <AnimatePresence mode="popLayout">
        <motion.div key={n} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}
          className="chroma-lg text-[12rem] leading-none">{n}</motion.div>
      </AnimatePresence>
      <div className="mt-6 text-2xl uppercase tracking-[0.4em] text-cyan">Get ready<span className="animate-blink">_</span></div>
    </div>
  );
}

function RoundComplete({
  s, n, score, board, timeUp, onReview,
}: { s: PlayState; n: RoundNo; score: number; board: LeaderboardResponse | null; timeUp: boolean; onReview: () => void }) {
  const m = ROUNDS[n];
  const speed = s.bonus.find((b) => b.kind === "speed_bonus");
  const quality = s.bonus.find((b) => b.kind === "quality");
  const revealed = s.round?.status === "revealed";

  const calib = useMemo(() => {
    if (n !== 1) return null;
    const rows = Object.values(s.answers).filter((a) => a.answer && a.feedback);
    const high = rows.filter((a) => (a.answer as R1Answer).confidence === "high");
    return { highN: high.length, highRight: high.filter((a) => a.feedback!.points > 0).length };
  }, [n, s.answers]);

  return (
    <div className="space-y-4">
      <GlassCard className="text-center" hi>
        <div className="eyebrow text-[0.75rem]">{timeUp ? "Time's up" : "Round complete"} · Round {n} · {n * 100} m reached</div>
        <div className="mt-2 text-8xl leading-none text-cyan [text-shadow:0_0_24px_rgba(77,227,255,0.45)]"><ScoreCounter value={score} /><span className="text-3xl text-mute">/20</span></div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {speed && <Pill tone="amber">Speed bonus +{speed.points}</Pill>}
          {quality && <Pill tone="violet">Quality mark +{quality.points}</Pill>}
          {n === 2 && <Pill>Indicative: your facilitator may adjust</Pill>}
        </div>
        {(s.event.revealMode === "instant" || revealed) && (
          <button className="btn btn-ghost mt-4" onClick={onReview}>Review your answers</button>
        )}
      </GlassCard>

      {calib && (calib.highN > 0 || s.cannotTeams !== null) && (
        <GlassCard>
          <h3 className="eyebrow mb-2">Calibration check</h3>
          {calib.highN > 0 && (
            <p className="text-lg text-[#c6d4ea]">You were <strong>Very</strong> confident on {calib.highN} item{calib.highN === 1 ? "" : "s"} and right on {calib.highRight}.</p>
          )}
          {s.cannotTeams !== null && (
            <p className="mt-2 text-lg text-[#c6d4ea]">
              <strong>{s.cannotTeams}</strong> team{s.cannotTeams === 1 ? "" : "s"} chose <em>Cannot determine</em> at least once. It&apos;s an honest
              answer: every item here has a known origin, so it doesn&apos;t score, but in real work admitting uncertainty beats a confident wrong guess.
            </p>
          )}
          <p className="mt-2 text-sm text-mute">Visual inspection alone cannot reliably establish authorship. AI detectors and human judgment both produce false positives and false negatives.</p>
        </GlassCard>
      )}

      <GlassCard className="border-amber/50">
        <div className="flex gap-3">
          <Lightbulb className="shrink-0 text-amber" aria-hidden />
          <div>
            <div className="eyebrow text-[0.72rem] text-amber">Learning takeaway</div>
            <p className="mt-1 text-2xl leading-snug">{m.takeaway}</p>
          </div>
        </div>
      </GlassCard>

      {s.event.soloDemo && <DemoNext n={n} />}

      {board && (
        <GlassCard>
          <div className="eyebrow mb-3 text-[0.72rem]">{s.event.soloDemo ? "Leaderboard" : <>Waiting for the next round<span className="animate-blink">_</span></>}</div>
          <LeaderboardTable rows={board.rows} highlight={s.team.id} limit={8} />
        </GlassCard>
      )}
    </div>
  );
}

function DemoNext({ n }: { n: RoundNo }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn btn-primary w-full" disabled={busy}
      onClick={async () => { setBusy(true); await api("/api/demo/advance", { method: "POST", json: { action: "next" } }).catch(() => setBusy(false)); }}>
      {n >= 5 ? "See final results" : `Reveal & go to Round ${n + 1}`} <ChevronRight size={18} />
    </button>
  );
}
