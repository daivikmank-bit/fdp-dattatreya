// Pure game-state logic: no I/O, so it is unit-testable.
// Route handlers load rows, call these functions, and write the returned patches.

export type EventStatus = "draft" | "lobby" | "running" | "paused" | "finished";
export type RoundStatus = "locked" | "intro" | "open" | "closed" | "revealed";

export type EventRow = {
  id: string;
  status: EventStatus;
  current_round: number;
  winners_announced_at: string | null;
};
export type RoundRow = {
  round_no: number;
  status: RoundStatus;
  duration_s: number;
  opens_at: string | null;
  closes_at: string | null;
  paused_at: string | null;
};

export const CONTROL_ACTIONS = [
  "open_lobby",
  "start_event",
  "show_intro",
  "start_timer",
  "pause",
  "resume",
  "extend",
  "close_round",
  "reveal",
  "next_round",
  "reset_round",
  "finish",
  "announce_winners",
  "stop_event",
] as const;
export type ControlAction = (typeof CONTROL_ACTIONS)[number];

export const COUNTDOWN_MS = 3000; // 3-2-1 before a round opens
export const EXTEND_MS = 30_000;

export type Transition = {
  event?: Partial<EventRow>;
  round?: { round_no: number; patch: Partial<RoundRow> };
  resetRound?: number; // delete that round's submissions/adjustments/completions
};

const iso = (ms: number) => new Date(ms).toISOString();
const ms = (s: string | null) => (s ? Date.parse(s) : NaN);

export class TransitionError extends Error {}

/** Effective phase of a round at `now`, including "time's up" without a background job. */
export type Phase = "locked" | "intro" | "countdown" | "open" | "paused" | "timeup" | "closed" | "revealed";

export function roundPhase(r: RoundRow | null | undefined, now: number): Phase {
  if (!r) return "locked";
  if (r.status === "open") {
    if (r.paused_at) return "paused";
    if (now < ms(r.opens_at)) return "countdown";
    if (now > ms(r.closes_at)) return "timeup";
    return "open";
  }
  return r.status;
}

/** Can a submission be accepted right now? (grace covers network latency) */
export function acceptsSubmissions(r: RoundRow | null | undefined, now: number, graceMs: number): boolean {
  if (!r || r.status !== "open" || r.paused_at) return false;
  return now >= ms(r.opens_at) && now <= ms(r.closes_at) + graceMs;
}

/** Remaining ms, frozen while paused. */
export function msLeft(r: RoundRow, now: number): number {
  if (!r.closes_at) return r.duration_s * 1000;
  const ref = r.paused_at ? ms(r.paused_at) : now;
  return Math.max(0, ms(r.closes_at) - Math.max(ref, ms(r.opens_at) || ref));
}

export function transition(
  ev: EventRow,
  rounds: RoundRow[],
  action: ControlAction,
  now: number,
  opts: { roundNo?: number } = {},
): Transition {
  const cur = rounds.find((r) => r.round_no === ev.current_round);
  const need = (cond: boolean, msg: string) => {
    if (!cond) throw new TransitionError(msg);
  };

  switch (action) {
    case "open_lobby":
      need(ev.status === "draft", "Lobby can only be opened from draft");
      return { event: { status: "lobby", current_round: 0 } };

    case "start_event":
      need(ev.status === "lobby" || ev.status === "draft", "Event already started");
      return { event: { status: "running", current_round: 1 }, round: { round_no: 1, patch: { status: "intro" } } };

    case "show_intro":
      need(!!cur && (cur.status === "locked" || cur.status === "intro"), "Round is past its intro");
      return { round: { round_no: cur!.round_no, patch: { status: "intro" } } };

    case "start_timer": {
      need(ev.status === "running", "Event is not running");
      need(!!cur && (cur.status === "intro" || cur.status === "locked"), "Round is not at intro");
      const opens = now + COUNTDOWN_MS;
      return {
        round: {
          round_no: cur!.round_no,
          patch: { status: "open", opens_at: iso(opens), closes_at: iso(opens + cur!.duration_s * 1000), paused_at: null },
        },
      };
    }

    case "pause": {
      need(ev.status === "running", "Event is not running");
      const t: Transition = { event: { status: "paused" } };
      if (cur && cur.status === "open" && !cur.paused_at && now <= ms(cur.closes_at)) {
        t.round = { round_no: cur.round_no, patch: { paused_at: iso(now) } };
      }
      return t;
    }

    case "resume": {
      need(ev.status === "paused", "Event is not paused");
      const t: Transition = { event: { status: "running" } };
      if (cur && cur.paused_at) {
        const shift = now - ms(cur.paused_at);
        const patch: Partial<RoundRow> = { paused_at: null, closes_at: iso(ms(cur.closes_at) + shift) };
        // If paused during the 3-2-1 countdown, shift the opening too.
        if (ms(cur.opens_at) > ms(cur.paused_at)) patch.opens_at = iso(ms(cur.opens_at) + shift);
        t.round = { round_no: cur.round_no, patch };
      }
      return t;
    }

    case "extend": {
      need(!!cur && cur.status === "open", "Round is not open");
      // If time already ran out, extend from now so teams actually get 30 s.
      const base = cur!.paused_at ? ms(cur!.closes_at) : Math.max(ms(cur!.closes_at), now);
      return { round: { round_no: cur!.round_no, patch: { closes_at: iso(base + EXTEND_MS) } } };
    }

    case "close_round": {
      need(!!cur && cur.status === "open", "Round is not open");
      const closes = Math.min(ms(cur!.closes_at), now);
      return {
        event: ev.status === "paused" ? { status: "running" } : undefined,
        round: { round_no: cur!.round_no, patch: { status: "closed", closes_at: iso(closes), paused_at: null } },
      };
    }

    case "reveal":
      need(!!cur && (cur.status === "closed" || cur.status === "open"), "Round must be closed first");
      need(cur!.status === "closed" || now > ms(cur!.closes_at), "Close the round before revealing");
      return { round: { round_no: cur!.round_no, patch: { status: "revealed", paused_at: null } } };

    case "next_round": {
      need(ev.status === "running", "Event is not running");
      need(!!cur && cur.status === "revealed", "Reveal this round first");
      if (ev.current_round >= 5) return { event: { status: "finished", current_round: 6 } };
      const next = ev.current_round + 1;
      return { event: { current_round: next }, round: { round_no: next, patch: { status: "intro" } } };
    }

    case "reset_round": {
      // Only the current round can be reset, so the event never jumps backwards.
      const n = opts.roundNo ?? ev.current_round;
      need(n >= 1 && n <= 5 && n === ev.current_round, "Only the current round can be reset");
      return {
        resetRound: n,
        round: { round_no: n, patch: { status: "intro", opens_at: null, closes_at: null, paused_at: null } },
        event: ev.status === "paused" ? { status: "running" } : undefined,
      };
    }

    case "finish":
      need(ev.status === "running" || ev.status === "paused", "Event is not running");
      return { event: { status: "finished", current_round: 6 } };

    case "announce_winners":
      need(ev.status === "finished", "Finish the event first");
      return { event: { winners_announced_at: iso(now) } };

    case "stop_event":
      return {
        event: { status: "finished", current_round: 6 },
        round:
          cur && cur.status === "open"
            ? { round_no: cur.round_no, patch: { status: "closed", closes_at: iso(Math.min(ms(cur.closes_at), now)), paused_at: null } }
            : undefined,
      };
  }
}
