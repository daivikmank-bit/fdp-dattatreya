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
import { GlassCard, Logo, Overlay, Pill, ProgressDots, ScoreCounter, TimerRing } from "./ui";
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
      <main className="grid flex-1 place-items-center p-6 text-white/60">
        {state.error && state.error.status !== 401 ? `Couldn't load: ${state.error.message}` : "Loading…"}
      </main>
    );
  }

  const ev = s.event;
  const total = s.roundScores.reduce((a, b) => a + b, 0);

  return (
    <div className="flex min-h-dvh flex-col" onPointerDown={unlockAudio}>
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/10 bg-navy-950/70 px-4 py-2 backdrop-blur">
        <span className="shrink-0 whitespace-nowrap"><Logo small /></span>
        <span className="min-w-0 truncate text-sm text-white/70">· {s.team.name}</span>
        {ev.isDemo && <span className="shrink-0 rounded bg-amber px-1.5 py-0.5 text-[10px] font-black text-navy-950">DEMO</span>}
        <span className="ml-auto shrink-0 whitespace-nowrap font-display font-bold text-cyan" aria-label={`Total score ${total}`}><ScoreCounter value={total} /> pts</span>
        <span title={connected ? "Live" : "Reconnecting… (polling)"}>{connected ? <Wifi size={16} className="text-success" /> : <WifiOff size={16} className="text-amber" />}</span>
        <button className="p-2" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 p-4 sm:p-6">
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
          <div className="text-center">
            <PauseCircle size={64} className="mx-auto text-amber" />
            <div className="mt-3 font-display text-2xl font-bold">Paused by facilitator</div>
          </div>
        </Overlay>
      )}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} role="alert"
            className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl bg-danger/90 px-4 py-3 text-center font-semibold text-white">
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
    <div className="space-y-6 pt-8 text-center">
      <Logo />
      <GlassCard>
        <div className="text-sm uppercase tracking-widest text-white/50">You&apos;re in</div>
        <div className="font-display text-3xl font-bold">{name}</div>
        <p className="mt-2 text-white/70">Waiting for the facilitator to start. Event code <strong className="text-cyan">{code}</strong></p>
      </GlassCard>
      <button className="btn btn-ghost" onClick={() => { unlockAudio(); setMuted(false); play("correct"); }}>
        <Volume2 size={18} /> {muted ? "Sound is muted: tap to enable" : "Tap to enable sound"}
      </button>
      <form action="/api/teams/leave" method="post" onSubmit={async (e) => { e.preventDefault(); await api("/api/teams/leave", { method: "POST" }); router.replace(`/join/${code}`); }}>
        <button className="inline-flex items-center gap-1 text-xs text-white/40 underline"><LogOut size={12} /> Not your team? Leave on this device</button>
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
          <div className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">Round {n} · {meta.theme}</div>
          <h2 className="truncate font-display text-xl font-bold">{meta.title}</h2>
          <div className="mt-2"><ProgressDots total={qs.length} current={idx} done={answeredIdx} /></div>
        </div>
        {revealed ? <Pill tone="violet">Revealed</Pill> : <TimerRing msLeft={msLeft} totalMs={r.durationS * 1000} paused={phase === "paused"} />}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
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

function RoundIntro({ n, solo }: { n: RoundNo; solo: boolean }) {
  const m = ROUNDS[n];
  const [busy, setBusy] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 pt-6">
      <div className="rounded-3xl bg-gradient-to-br from-violet to-fuchsia p-[1px]">
        <div className="rounded-3xl bg-navy-950/90 p-6 sm:p-8">
          <div className="text-sm font-semibold uppercase tracking-widest text-fuchsia-300">Round {n} · {m.theme}</div>
          <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{m.title}</h1>
          <ul className="mt-4 space-y-2">
            {m.bullets.map((b) => <li key={b} className="flex gap-2"><span className="text-cyan">▸</span>{b}</li>)}
          </ul>
          <div className="mt-5 flex gap-2">
            <Pill tone="cyan">{n === 2 ? "90 s writing" : `${Math.round(m.durationS / 60)} min`}</Pill>
            <Pill tone="violet">20 points</Pill>
          </div>
        </div>
      </div>
      {solo ? (
        <button className="btn btn-primary w-full" disabled={busy}
          onClick={async () => { setBusy(true); await api("/api/demo/advance", { method: "POST", json: { action: "start" } }).catch(() => setBusy(false)); }}>
          Start round {n}
        </button>
      ) : (
        <p className="text-center text-sm text-white/50">Get ready. The facilitator will start the timer.</p>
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
          className="font-display text-9xl font-black text-gradient">{n}</motion.div>
      </AnimatePresence>
      <div className="mt-4 text-white/60">Get ready…</div>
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
      <GlassCard className="text-center">
        <div className="text-sm uppercase tracking-widest text-white/50">{timeUp ? "Time's up" : "Round complete"} · Round {n}</div>
        <div className="font-display text-6xl font-black text-cyan"><ScoreCounter value={score} /><span className="text-2xl text-white/40">/20</span></div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {speed && <Pill tone="amber">Speed bonus +{speed.points}</Pill>}
          {quality && <Pill tone="violet">Quality mark +{quality.points}</Pill>}
          {n === 2 && <Pill>Indicative: your facilitator may adjust</Pill>}
        </div>
        {(s.event.revealMode === "instant" || revealed) && (
          <button className="mt-3 text-sm text-cyan underline" onClick={onReview}>Review your answers</button>
        )}
      </GlassCard>

      {calib && (calib.highN > 0 || s.cannotTeams !== null) && (
        <GlassCard>
          <h3 className="font-display font-semibold">Calibration check</h3>
          {calib.highN > 0 && (
            <p className="text-white/80">You were <strong>Very</strong> confident on {calib.highN} item{calib.highN === 1 ? "" : "s"} and right on {calib.highRight}.</p>
          )}
          {s.cannotTeams !== null && (
            <p className="mt-2 text-white/80">
              <strong>{s.cannotTeams}</strong> team{s.cannotTeams === 1 ? "" : "s"} chose <em>Cannot determine</em> at least once. It&apos;s an honest
              answer: every item here has a known origin, so it doesn&apos;t score, but in real work admitting uncertainty beats a confident wrong guess.
            </p>
          )}
          <p className="mt-2 text-sm text-white/60">Visual inspection alone cannot reliably establish authorship. AI detectors and human judgment both produce false positives and false negatives.</p>
        </GlassCard>
      )}

      <GlassCard className="border-fuchsia/40">
        <div className="flex gap-3">
          <Lightbulb className="shrink-0 text-amber" aria-hidden />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber">Learning takeaway</div>
            <p className="font-display text-lg font-semibold">{m.takeaway}</p>
          </div>
        </div>
      </GlassCard>

      {s.event.soloDemo && <DemoNext n={n} />}

      {board && (
        <GlassCard>
          <div className="mb-2 text-sm text-white/60">{s.event.soloDemo ? "Leaderboard" : "Waiting for the next round…"}</div>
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
