import { handle, json } from "@/lib/http";
import { requireTeam } from "@/lib/auth/team-session";
import { playState } from "@/lib/engine/play";

export const GET = handle(async () => {
  const team = await requireTeam();
  return json(await playState(team, Date.now()));
});
