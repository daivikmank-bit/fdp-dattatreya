import { describe, expect, it } from "vitest";
import {
  acceptsSubmissions,
  roundPhase,
  transition,
  TransitionError,
  msLeft,
  type EventRow,
  type RoundRow,
} from "@/lib/engine/state";

const T0 = Date.parse("2026-12-20T10:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();

const ev = (p: Partial<EventRow> = {}): EventRow => ({ id: "e", status: "running", current_round: 1, winners_announced_at: null, ...p });
const rd = (p: Partial<RoundRow> = {}): RoundRow => ({
  round_no: 1, status: "intro", duration_s: 240, opens_at: null, closes_at: null, paused_at: null, ...p,
});
const open = (p: Partial<RoundRow> = {}) =>
  rd({ status: "open", opens_at: iso(T0), closes_at: iso(T0 + 240_000), ...p });

describe("transition", () => {
  it("start_timer opens after a 3 s countdown for the round's duration", () => {
    const t = transition(ev(), [rd()], "start_timer", T0);
    expect(t.round?.patch.opens_at).toBe(iso(T0 + 3000));
    expect(t.round?.patch.closes_at).toBe(iso(T0 + 3000 + 240_000));
  });

  it("pause then resume shifts closes_at by the paused time", () => {
    const p = transition(ev(), [open()], "pause", T0 + 60_000);
    expect(p.event?.status).toBe("paused");
    const paused = open({ paused_at: p.round!.patch.paused_at! });
    const r = transition(ev({ status: "paused" }), [paused], "resume", T0 + 90_000);
    expect(r.round?.patch.closes_at).toBe(iso(T0 + 240_000 + 30_000));
    expect(r.round?.patch.paused_at).toBeNull();
  });

  it("extend adds 30 s", () => {
    const t = transition(ev(), [open()], "extend", T0 + 1000);
    expect(t.round?.patch.closes_at).toBe(iso(T0 + 270_000));
  });

  it("extend after time ran out gives 30 s from now", () => {
    const t = transition(ev(), [open()], "extend", T0 + 300_000);
    expect(t.round?.patch.closes_at).toBe(iso(T0 + 330_000));
  });

  it("close_round never moves closes_at later", () => {
    const t = transition(ev(), [open()], "close_round", T0 + 500_000);
    expect(t.round?.patch.closes_at).toBe(iso(T0 + 240_000));
  });

  it("reveal requires the round to be over", () => {
    expect(() => transition(ev(), [open()], "reveal", T0 + 1000)).toThrow(TransitionError);
    expect(transition(ev(), [rd({ status: "closed" })], "reveal", T0).round?.patch.status).toBe("revealed");
  });

  it("next_round after round 5 finishes the event", () => {
    const t = transition(ev({ current_round: 5 }), [rd({ round_no: 5, status: "revealed" })], "next_round", T0);
    expect(t.event).toEqual({ status: "finished", current_round: 6 });
  });

  it("next_round moves to the next intro", () => {
    const t = transition(ev(), [rd({ status: "revealed" })], "next_round", T0);
    expect(t.event?.current_round).toBe(2);
    expect(t.round).toEqual({ round_no: 2, patch: { status: "intro" } });
  });

  it("reset_round only resets the current round", () => {
    expect(transition(ev(), [open()], "reset_round", T0).resetRound).toBe(1);
    expect(() => transition(ev({ current_round: 2 }), [], "reset_round", T0, { roundNo: 1 })).toThrow();
  });
});

describe("round phase & acceptance", () => {
  it("countdown, open, timeup", () => {
    const r = open({ opens_at: iso(T0 + 3000) });
    expect(roundPhase(r, T0)).toBe("countdown");
    expect(roundPhase(r, T0 + 5000)).toBe("open");
    expect(roundPhase(r, T0 + 250_000)).toBe("timeup");
  });

  it("grace window", () => {
    const r = open();
    expect(acceptsSubmissions(r, T0 + 241_999, 2000)).toBe(true);
    expect(acceptsSubmissions(r, T0 + 242_001, 2000)).toBe(false);
    expect(acceptsSubmissions(open({ paused_at: iso(T0 + 10) }), T0 + 20, 2000)).toBe(false);
    expect(acceptsSubmissions(rd({ status: "closed" }), T0, 2000)).toBe(false);
  });

  it("msLeft freezes while paused", () => {
    const r = open({ paused_at: iso(T0 + 40_000) });
    expect(msLeft(r, T0 + 100_000)).toBe(200_000);
  });
});
