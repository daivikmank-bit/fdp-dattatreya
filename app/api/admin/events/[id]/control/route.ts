import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { eventById, roundsOf } from "@/lib/engine/data";
import { CONTROL_ACTIONS, transition } from "@/lib/engine/state";
import { applyTransition } from "@/lib/engine/apply";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";

const Body = z.object({ action: z.enum(CONTROL_ACTIONS), roundNo: z.number().int().min(1).max(5).optional() });

export const POST = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/control">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const b = Body.parse(await body(req));
  const ev = await eventById(id);
  const rounds = await roundsOf(ev.id);
  const t = transition(ev, rounds, b.action, Date.now(), { roundNo: b.roundNo });

  await applyTransition(ev.id, t);

  await audit(ev.id, email, b.action, { roundNo: b.roundNo ?? ev.current_round, ...t });
  await broadcast(ev.code, "event");
  return json({ ok: true });
}, { mutating: true });
