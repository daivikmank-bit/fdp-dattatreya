import "server-only";
import { redirect } from "next/navigation";
import { getGoogleUser } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";

async function adminEmail(): Promise<{ status: "ok"; email: string; id: string } | { status: "anon" | "forbidden" }> {
  const user = await getGoogleUser();
  if (!user?.email) return { status: "anon" };
  const email = user.email.toLowerCase();
  const { data } = await db().from("admins").select("email").eq("email", email).maybeSingle();
  return data ? { status: "ok", email, id: user.id } : { status: "forbidden" };
}

/** For admin pages: redirects when not allowed. */
export async function requireAdmin(next = "/admin") {
  const r = await adminEmail();
  if (r.status !== "ok") redirect(r.status === "anon" ? `/login?next=${encodeURIComponent(next)}` : "/not-authorized");
  return r.email;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** For admin API routes: throws 401/403 HttpError. */
export async function requireAdminApi() {
  const r = await adminEmail();
  if (r.status !== "ok") throw r.status === "anon" ? new HttpError(401, "Sign in required") : new HttpError(403, "Not an admin");
  return r.email;
}

/** Like requireAdminApi, but also returns the Supabase user id. */
export async function requireAdminUserApi() {
  const r = await adminEmail();
  if (r.status !== "ok") throw r.status === "anon" ? new HttpError(401, "Sign in required") : new HttpError(403, "Not an admin");
  return { email: r.email, id: r.id };
}
