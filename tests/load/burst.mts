/**
 * Load test (imp-plan.md: 60 teams × 2 devices answering in the same 5-second burst).
 * Creates a throwaway event with Round 1 open and 60 teams, then fires
 * every team's two devices at the same Round 1 questions inside 5 seconds. Checks p95 latency,
 * that no request failed, and that exactly one submission per team per question was stored.
 * Deletes the event (and with it the teams and submissions) at the end.
 *
 * Needs .env.local (service role key and TEAM_SESSION_SECRET, which must match the target's).
 * Run against a production build or the deployed site, not `next dev`:
 *   node --env-file=.env.local tests/load/burst.mts https://your-app.vercel.app
 * Results depend on the network between this machine and the app: run it from a decent connection.
 */
import { SignJWT } from "jose";

const B = process.argv[2] ?? "http://localhost:3000";
const U = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const S = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const TEAMS = Number(process.env.TEAMS ?? 60);
const DEVICES = 2;
const QUESTIONS = 3; // questions each team answers during the burst
const WINDOW_MS = 5000;

const rest = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`${U}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=representation", ...init.headers },
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
};
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];

const code = "L" + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z0-9]/g, "X");
const now = Date.now();
const [ev] = await rest("events", {
  method: "POST",
  body: JSON.stringify({ code, name: "LOAD TEST (auto-deleted)", is_demo: true, status: "running", current_round: 1 }),
});
let exitCode = 0;
try {
  await rest("rounds", {
    method: "POST",
    body: JSON.stringify([1, 2, 3, 4, 5].map((n) => ({
      event_id: ev.id, round_no: n, duration_s: 600,
      status: n === 1 ? "open" : "locked",
      opens_at: n === 1 ? new Date(now - 1000).toISOString() : null,
      closes_at: n === 1 ? new Date(now + 10 * 60_000).toISOString() : null,
    }))),
  });
  const qs: { id: string }[] = await rest("questions?select=id&round_no=eq.1&active=eq.true&order=position");
  const qids = qs.slice(0, QUESTIONS).map((q) => q.id);
  console.log(`event ${code}: ${TEAMS} teams × ${DEVICES} devices × ${qids.length} questions in ${WINDOW_MS / 1000}s`);

  // Teams are created directly and given signed session cookies (the same ones /api/teams/register sets),
  // so the test also works against the deployed site, where sign-ups are limited per address.
  const teams: { id: string }[] = await rest("teams?select=id", {
    method: "POST",
    body: JSON.stringify(Array.from({ length: TEAMS }, (_, i) => ({
      event_id: ev.id, name: `Load Team ${String(i + 1).padStart(2, "0")}`, pin_hash: "load-test-no-pin",
    }))),
  });
  const key = new TextEncoder().encode(process.env.TEAM_SESSION_SECRET!);
  const cookies = await Promise.all(teams.map(async (t) =>
    "aq_team=" + await new SignJWT({ event_id: ev.id }).setProtectedHeader({ alg: "HS256" }).setSubject(t.id).setIssuedAt().setExpirationTime("1h").sign(key)));
  console.log(`registered ${cookies.length} teams`);

  // The burst: every (team, device, question) request starts at a random moment inside the window.
  type Res = { ms: number; status: number; duplicate?: boolean; err?: string };
  const t0 = performance.now();
  const jobs: Promise<Res>[] = [];
  for (const cookie of cookies)
    for (let d = 0; d < DEVICES; d++)
      for (const qid of qids)
        jobs.push(new Promise((done) => setTimeout(async () => {
          const s = performance.now();
          try {
            const r = await fetch(`${B}/api/play/submit`, {
              method: "POST",
              headers: { Origin: B, "Content-Type": "application/json", Cookie: cookie },
              body: JSON.stringify({ questionId: qid, answer: { choice: d ? "human" : "ai", confidence: "mid" } }),
            });
            const j = await r.json().catch(() => ({}));
            done({ ms: performance.now() - s, status: r.status, duplicate: j.duplicate, err: r.ok ? undefined : j.error });
          } catch (e) {
            done({ ms: performance.now() - s, status: 0, err: String(e) });
          }
        }, Math.random() * WINDOW_MS)));
  const res = await Promise.all(jobs);
  const wall = performance.now() - t0;

  const ok = res.filter((r) => r.status === 200);
  const lat = res.map((r) => r.ms);
  const stored: unknown[] = await rest(`submissions?select=id&event_id=eq.${ev.id}`);
  const expected = cookies.length * qids.length;
  const errors = res.filter((r) => r.status !== 200);
  const p95 = pct(lat, 95);

  console.log(`requests ${res.length} in ${(wall / 1000).toFixed(1)}s · ok ${ok.length} · errors ${errors.length} · duplicates ${ok.filter((r) => r.duplicate).length}`);
  console.log(`latency ms: p50 ${pct(lat, 50).toFixed(0)} · p95 ${p95.toFixed(0)} · p99 ${pct(lat, 99).toFixed(0)} · max ${Math.max(...lat).toFixed(0)}`);
  console.log(`stored submissions ${stored.length} (expected ${expected})`);
  if (errors.length) console.log("first errors:", errors.slice(0, 5));

  const pass = errors.length === 0 && stored.length === expected && p95 < 500;
  console.log(pass ? "PASS  p95 < 500 ms, no lost or doubled submissions" : "FAIL");
  if (!pass) exitCode = 1;
} finally {
  await rest(`events?id=eq.${ev.id}`, { method: "DELETE" });
  const left = await rest(`teams?select=id&event_id=eq.${ev.id}`);
  console.log(`cleanup: event deleted, ${left.length} teams left`);
}
process.exit(exitCode);
