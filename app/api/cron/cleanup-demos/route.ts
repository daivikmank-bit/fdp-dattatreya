import { handle, json } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";

/** Daily Vercel cron: deletes demo events older than 24 h (teams, rounds, answers cascade). */
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db().from("events").delete().eq("is_demo", true).lt("created_at", cutoff).select("id");
  if (error) throw error;
  return json({ deleted: data?.length ?? 0 });
});
