// Fixed-window limiter held in memory. On Vercel each instance has its own map,
// so this is a speed bump, not a guarantee. PIN attempts use the DB instead.
const hits = new Map<string, { n: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const h = hits.get(key);
  if (!h || h.reset <= now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    return true;
  }
  h.n++;
  return h.n <= limit;
}
