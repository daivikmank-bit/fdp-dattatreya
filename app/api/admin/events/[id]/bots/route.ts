import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { eventById } from "@/lib/engine/data";
import { addBots } from "@/lib/engine/bots";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";

const Body = z.object({ count: z.number().int().min(1).max(12) });

/** Demo events only: fill a rehearsal with bot teams. */
export const POST = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/bots">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const { count } = Body.parse(await body(req));
  const ev = await eventById(id);
  if (!ev.is_demo) throw new HttpError(400, "Bots can only be added to demo events");
  const added = await addBots(ev.id, count);
  await audit(ev.id, email, "add_bots", { requested: count, added });
  await broadcast(ev.code, "event");
  return json({ added });
}, { mutating: true });
