import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/supabase/admin";
import { HttpError } from "./require-admin";

export const TEAM_COOKIE = "aq_team";
const TTL_S = 12 * 60 * 60;

function secret() {
  const s = process.env.TEAM_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("TEAM_SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function setTeamCookie(teamId: string, eventId: string) {
  const token = await new SignJWT({ event_id: eventId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(teamId)
    .setIssuedAt()
    .setExpirationTime(`${TTL_S}s`)
    .sign(secret());
  (await cookies()).set(TEAM_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_S,
  });
}

export async function clearTeamCookie() {
  (await cookies()).delete(TEAM_COOKIE);
}

export async function readTeamSession(): Promise<{ teamId: string; eventId: string } | null> {
  const token = (await cookies()).get(TEAM_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.event_id !== "string") return null;
    return { teamId: payload.sub, eventId: payload.event_id };
  } catch {
    return null;
  }
}

export type TeamRow = { id: string; event_id: string; name: string; captain_email: string | null };

/** Verifies the cookie and that the team still exists. Throws 401 otherwise. */
export async function requireTeam(): Promise<TeamRow> {
  const s = await readTeamSession();
  if (!s) throw new HttpError(401, "Not joined");
  const { data } = await db()
    .from("teams")
    .select("id, event_id, name, captain_email")
    .eq("id", s.teamId)
    .eq("event_id", s.eventId)
    .maybeSingle();
  if (!data) throw new HttpError(401, "Team not found");
  // best-effort presence timestamp
  void db().from("teams").update({ last_seen_at: new Date().toISOString() }).eq("id", s.teamId).then(() => {});
  return data as TeamRow;
}
