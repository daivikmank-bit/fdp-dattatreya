import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req); // blocks cross-site logout requests
  } catch {
    return NextResponse.json({ error: "Bad Origin" }, { status: 403 });
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
