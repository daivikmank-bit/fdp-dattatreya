import { handle, json } from "@/lib/http";
import { clearTeamCookie } from "@/lib/auth/team-session";

/** Signs this device out of its team (the team itself stays). */
export const POST = handle(async () => {
  await clearTeamCookie();
  return json({ ok: true });
}, { mutating: true });
