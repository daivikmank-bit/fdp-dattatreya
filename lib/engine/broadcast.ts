import "server-only";

export type Scope = "event" | "round" | "leaderboard" | "tiebreak";
const last = new Map<string, number>();

/**
 * Sends `{type:'changed', scope}` on channel `event:<CODE>` through the Realtime REST API.
 * Messages carry no data; clients refetch. Leaderboard pings are throttled to 1/s per event.
 */
export async function broadcast(code: string, scope: Scope, opts: { throttle?: boolean } = {}) {
  const key = `${code}:${scope}`;
  const now = Date.now();
  if (opts.throttle && now - (last.get(key) ?? 0) < 1000) return;
  last.set(key, now);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !k) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: k, Authorization: `Bearer ${k}` },
      body: JSON.stringify({
        messages: [{ topic: `event:${code}`, event: "changed", payload: { type: "changed", scope } }],
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (e) {
    console.warn("broadcast failed", e); // clients fall back to polling
  }
}
