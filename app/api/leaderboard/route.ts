import { handle, json } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { eventByCode, roundsOf, publicEventState, publicLeaderboardFor } from "@/lib/engine/data";
import { simulateBots } from "@/lib/engine/bots";

/** Public: event phase + leaderboard rows (no answers, no emails). Used by /screen and phones. */
export const GET = handle(async (req: Request) => {
  const code = new URL(req.url).searchParams.get("code");
  if (!code || !/^[A-Za-z0-9]{4,8}$/.test(code)) throw new HttpError(400, "code required");
  const ev = await eventByCode(code);
  const now = Date.now();
  const rounds = await roundsOf(ev.id);
  await simulateBots(ev, rounds, now);
  const rows = await publicLeaderboardFor(ev);
  return json({ ...publicEventState(ev, rounds, now), rows });
});
