import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { requireTeam } from "@/lib/auth/team-session";
import { eventById, roundsOf } from "@/lib/engine/data";
import { applyTransition } from "@/lib/engine/apply";
import { transition, type ControlAction } from "@/lib/engine/state";
import { broadcast } from "@/lib/engine/broadcast";
import { simulateBots } from "@/lib/engine/bots";

const Body = z.object({ action: z.enum(["start", "next"]) });

/**
 * The solo-demo player drives the game: "start" opens the round timer,
 * "next" closes + reveals the current round and moves on (after R5: final screen + winners).
 * Only works on solo demo events, so a real event can never be advanced by a team.
 */
export const POST = handle(async (req: Request) => {
  const team = await requireTeam();
  const { action } = Body.parse(await body(req));
  let ev = await eventById(team.event_id);
  if (!ev.is_demo || ev.created_by) throw new HttpError(403, "Only available in solo demo mode");

  const steps: ControlAction[] = [];
  const step = async (a: ControlAction) => {
    const t = transition(ev, await roundsOf(ev.id), a, Date.now());
    await applyTransition(ev.id, t);
    ev = await eventById(ev.id);
    steps.push(a);
  };

  const cur = () => roundsOf(ev.id).then((rs) => rs.find((r) => r.round_no === ev.current_round));
  if (action === "start") {
    const r = await cur();
    if (r && (r.status === "intro" || r.status === "locked")) await step("start_timer");
  } else {
    let r = await cur();
    if (r?.status === "open") {
      await simulateBots(ev, await roundsOf(ev.id), Date.now(), { finishRound: true });
      await step("close_round");
      r = await cur();
    }
    if (r?.status === "closed") { await step("reveal"); r = await cur(); }
    if (r?.status === "revealed") await step("next_round");
    if (ev.status === "finished" && !ev.winners_announced_at) await step("announce_winners");
  }
  await broadcast(ev.code, "event");
  return json({ ok: true, steps });
}, { mutating: true });
