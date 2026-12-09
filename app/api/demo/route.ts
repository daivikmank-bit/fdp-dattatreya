import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { setTeamCookie } from "@/lib/auth/team-session";
import { db } from "@/lib/supabase/admin";
import { createEvent, roundsOf } from "@/lib/engine/data";
import { addBots } from "@/lib/engine/bots";
import { applyTransition } from "@/lib/engine/apply";
import { transition } from "@/lib/engine/state";
import { normaliseTeamName, teamNameProblem } from "@/lib/names";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

const Body = z.object({ name: z.string().max(60) });
const BOTS = 8;

/** Solo demo: a new demo event with 8 bots, the player's team, and Round 1 at its intro. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`demo:${ip}`, 5, 10 * 60_000)) throw new HttpError(429, "Too many demos started, try again in a few minutes");

  const name = normaliseTeamName(Body.parse(await body(req)).name);
  const problem = teamNameProblem(name);
  if (problem) throw new HttpError(400, problem);

  const ev = await createEvent({ name: "AI Quest 2026 · Demo", isDemo: true, createdBy: null });
  await addBots(ev.id, BOTS);
  const { data: team, error } = await db()
    .from("teams")
    .insert({ event_id: ev.id, name, pin_hash: await bcrypt.hash(crypto.randomUUID(), 4) })
    .select("id")
    .single();
  if (error?.code === "23505") throw new HttpError(409, "Pick a name that isn't one of the bots");
  if (error) throw error;

  await applyTransition(ev.id, transition(ev, await roundsOf(ev.id), "start_event", Date.now()));
  await audit(ev.id, `ip:${ip}`, "demo_start", { team: name });
  await setTeamCookie(team.id, ev.id);
  return json({ code: ev.code });
}, { mutating: true });
