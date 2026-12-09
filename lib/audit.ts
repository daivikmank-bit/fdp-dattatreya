import "server-only";
import { db } from "@/lib/supabase/admin";

export async function audit(eventId: string | null, actor: string, action: string, detail?: unknown) {
  await db().from("audit_log").insert({ event_id: eventId, actor, action, detail: detail ?? null });
}
