import "server-only";
import { createClient } from "@supabase/supabase-js";

// Untyped schema on purpose: tables are described in supabase/migrations and validated with Zod at the edges.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const make = (url: string, key: string) => createClient<any>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
let admin: ReturnType<typeof make> | null = null;

/** Service-role client. Bypasses RLS: only ever import from server code. */
export function db() {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase env vars are missing (see .env.example)");
    admin = make(url, key);
  }
  return admin;
}
