import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { requireAdminApi, requireAdminUserApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { createEvent } from "@/lib/engine/data";
import { audit } from "@/lib/audit";

export const GET = handle(async () => {
  await requireAdminApi();
  const { data, error } = await db()
    .from("events")
    .select("id, code, name, status, current_round, is_demo, created_at, teams(count)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return json({ events: data });
});

const Body = z.object({
  name: z.string().max(80).optional(),
  isDemo: z.boolean().optional(),
  revealMode: z.enum(["instant", "end_of_round"]).optional(),
});

export const POST = handle(async (req: Request) => {
  const { email, id: userId } = await requireAdminUserApi();
  const b = Body.parse(await body(req));
  const ev = await createEvent({ name: b.name, isDemo: b.isDemo, revealMode: b.revealMode, createdBy: userId });
  await audit(ev.id, email, "create_event", b);
  return json({ event: ev });
}, { mutating: true });
