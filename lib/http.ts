import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "@/lib/auth/require-admin";
import { TransitionError } from "@/lib/engine/state";

/** Same-origin check for POST/PUT/PATCH/DELETE. */
export function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) throw new HttpError(403, "Missing Origin");
  const allowed = new Set<string>();
  if (process.env.NEXT_PUBLIC_SITE_URL) allowed.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    allowed.add(`${proto}://${host}`);
  }
  if (!allowed.has(origin)) throw new HttpError(403, "Bad Origin");
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Wraps a route handler: maps known errors to JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>, opts: { mutating?: boolean } = {}) {
  return async (...args: A): Promise<Response> => {
    try {
      if (opts.mutating) checkOrigin(args[0] as Request);
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      if (e instanceof TransitionError) return json({ error: e.message }, 409);
      if (e instanceof ZodError) return json({ error: "Invalid request", issues: e.issues }, 400);
      console.error(e);
      return json({ error: "Server error" }, 500);
    }
  };
}

export async function body(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
}
