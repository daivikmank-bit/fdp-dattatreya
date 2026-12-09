/* eslint-disable @typescript-eslint/no-explicit-any -- test script over untyped JSON responses */
// Live end-to-end test of a facilitator-run event against the real Supabase project.
// Needs the dev server running (npm run dev) and .env.local loaded:
//   set -a; . ./.env.local; set +a; node tests/e2e/live-admin.mts
// It creates a temporary admin + non-admin user and a rehearsal event, then deletes all of it.
const B = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const U = process.env.NEXT_PUBLIC_SUPABASE_URL!, A = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, S = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const REF = new URL(U).hostname.split(".")[0];
const ADMIN_EMAIL = "aq-e2e-admin@example.test", OTHER_EMAIL = "aq-e2e-other@example.test";
const PASSWORD = crypto.randomUUID() + "Aa1!";
const sv = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json" };

const results: [string, string, string][] = [];
const check = (name: string, ok: boolean, extra = "") => results.push([ok ? "PASS" : "FAIL", name, extra]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${U}/rest/v1/${path}`, { ...init, headers: { ...sv, ...init.headers } }).then(async (r) => {
    const t = await r.text();
    if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${r.status} ${t}`);
    return t ? JSON.parse(t) : null;
  });

/** Minimal client with its own cookie jar. */
function client() {
  const jar = new Map<string, string>();
  return {
    jar,
    async call(path: string, json?: unknown, method = json === undefined ? "GET" : "POST") {
      const r = await fetch(B + path, {
        method, redirect: "manual",
        headers: { Origin: B, "Content-Type": "application/json", Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") },
        body: json === undefined ? undefined : JSON.stringify(json),
      });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
      const text = await r.text();
      let data: any = text;
      try { data = JSON.parse(text); } catch {}
      return { status: r.status, data, headers: r.headers };
    },
  };
}

/** Signs in with a password and stores the Supabase session cookie the way @supabase/ssr does. */
async function signedIn(email: string) {
  const r = await fetch(`${U}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: A, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }) });
  const session = await r.json();
  if (!session.access_token) throw new Error("password sign-in failed: " + JSON.stringify(session));
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const c = client();
  const name = `sb-${REF}-auth-token`;
  if (value.length <= 3180) c.jar.set(name, value);
  else for (let i = 0, n = 0; i < value.length; i += 3180, n++) c.jar.set(`${name}.${n}`, value.slice(i, i + 3180));
  return c;
}

const userIds: string[] = [];
let eventId: string | null = null;

async function setup() {
  for (const email of [ADMIN_EMAIL, OTHER_EMAIL]) {
    const r = await fetch(`${U}/auth/v1/admin/users`, { method: "POST", headers: sv, body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }) }).then((x) => x.json());
    if (!r.id) throw new Error("create user failed: " + JSON.stringify(r));
    userIds.push(r.id);
  }
  await rest("admins", { method: "POST", body: JSON.stringify({ email: ADMIN_EMAIL }) });
}

async function cleanup() {
  if (eventId) {
    await rest(`audit_log?event_id=eq.${eventId}`, { method: "DELETE" });
    await rest(`events?id=eq.${eventId}`, { method: "DELETE" });
  }
  await rest(`admins?email=eq.${ADMIN_EMAIL}`, { method: "DELETE" });
  for (const id of userIds) await fetch(`${U}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: sv });
}

function correct(kind: string, key: any) {
  switch (kind) {
    case "human_or_ai": return { choice: key.truth, confidence: "high" };
    case "prompt": return { text: "explain linked lists please to my class" };
    case "catch_error": return { sentences: key.wrong, reason: key.reason };
    case "collab": return { card: key.card, justification: key.justification, risks: [key.validRisks[0]], note: "Human + AI, but anonymise student data first." };
    case "ethics": return { verdict: key.verdict, justification: key.justification };
  }
}

async function main() {
  await setup();
  const admin = await signedIn(ADMIN_EMAIL);
  const other = await signedIn(OTHER_EMAIL);
  const anon = client();

  // --- authorization
  check("non-admin Google user gets 403 on admin API", (await other.call("/api/admin/events")).status === 403);
  check("signed-out gets 401 on admin API", (await anon.call("/api/admin/events")).status === 401);
  const page = await other.call("/admin");
  check("non-admin opening /admin is sent to /not-authorized", page.status === 307 && String(page.headers.get("location")).includes("/not-authorized"));
  check("admin can open /admin", (await admin.call("/admin")).status === 200);

  // --- event + teams
  const created = await admin.call("/api/admin/events", { name: "E2E rehearsal", isDemo: true });
  eventId = created.data.event.id;
  const code = created.data.event.code;
  check("admin creates event", created.status === 200 && !!code);
  check("add bots to rehearsal", (await admin.call(`/api/admin/events/${eventId}/bots`, { count: 4 })).data.added === 4);

  const t1 = client(), t2 = client(), t2b = client();
  const reg1 = await t1.call("/api/teams/register", { code, name: "Team Alpha" });
  const reg2 = await t2.call("/api/teams/register", { code, name: "Team Beta" });
  check("team registers and gets a 4-digit PIN", reg1.status === 200 && /^\d{4}$/.test(reg1.data.pin));
  check("duplicate team name refused (case-insensitive)", (await client().call("/api/teams/register", { code, name: "team alpha" })).status === 409);
  check("wrong PIN refused", (await client().call("/api/teams/rejoin", { code, name: "Team Beta", pin: reg2.data.pin === "0000" ? "1111" : "0000" })).status === 401);
  check("second device rejoins with name + PIN", (await t2b.call("/api/teams/rejoin", { code, name: "team beta", pin: reg2.data.pin })).status === 200);

  const ctl = (action: string) => admin.call(`/api/admin/events/${eventId}/control`, { action });
  const state = (c = t1) => c.call("/api/play/state").then((r) => r.data);
  const keysFor = async (qs: any[]) => rest(`answer_keys?select=question_id,key&question_id=in.(${qs.map((q) => q.id).join(",")})`);

  check("cannot start timer before event starts", (await ctl("start_timer")).status === 409);
  await ctl("open_lobby");
  check("lobby -> start event", (await ctl("start_event")).status === 200 && (await state()).round.status === "intro");

  // --- Round 1: pause / resume / extend / late answer
  await ctl("start_timer");
  await sleep(3300);
  let s = await state();
  const r1keys = await keysFor(s.questions);
  const k = (id: string) => r1keys.find((x: any) => x.question_id === id).key;
  for (const q of s.questions.slice(0, 7)) await t1.call("/api/play/submit", { questionId: q.id, answer: correct(q.kind, k(q.id)) });
  const closes0 = Date.parse(s.round.closesAt);
  await ctl("pause");
  const paused = await t1.call("/api/play/submit", { questionId: s.questions[7].id, answer: correct("human_or_ai", k(s.questions[7].id)) });
  check("answer while paused refused", paused.status === 409 && /Paused/.test(paused.data.error), paused.data.error);
  await sleep(2000);
  await ctl("resume");
  s = await state();
  const shift = Date.parse(s.round.closesAt) - closes0;
  check("resume shifts the deadline by the paused time", shift >= 1800 && shift <= 4000, `${shift} ms`);
  await ctl("extend");
  const s2 = await state();
  check("+30 s extends the deadline", Date.parse(s2.round.closesAt) - Date.parse(s.round.closesAt) === 30_000);
  await t1.call("/api/play/submit", { questionId: s.questions[7].id, answer: correct("human_or_ai", k(s.questions[7].id)) });
  const done1 = await t1.call("/api/play/complete-round", { roundNo: 1 });
  check("speed bonus after all 8 correct", done1.data.bonus === 4, `bonus ${done1.data.bonus}`);
  await t2.call("/api/play/submit", { questionId: s.questions[0].id, answer: { choice: "cannot", confidence: "low" } });
  check("teammate's second phone sees the same answers", Object.keys((await state(t2b)).answers).length === 1);
  await ctl("close_round");
  const late = await t2.call("/api/play/submit", { questionId: s.questions[1].id, answer: { choice: "ai", confidence: "low" } });
  check("answer after the round is closed refused", late.status === 409 && /Time's up/.test(late.data.error), late.data.error);
  check("cannot go to next round before reveal", (await ctl("next_round")).status === 409);
  await ctl("reveal");
  s = await state(t2);
  const unanswered = s.questions.find((q: any) => s.answers[q.id]?.answer === null);
  check("after reveal, unanswered questions show the key", !!unanswered && !!s.answers[unanswered.id].feedback.key);
  const adm = (await admin.call(`/api/admin/events/${eventId}`)).data;
  check("control room sees R1 answer counts", adm.perQuestion[0].answered >= 2 && adm.teams.length === 6, `teams ${adm.teams.length}`);
  const r1stats = adm.cannotStats as { questionId: string; count: number }[] | undefined;
  check("control room counts 'Cannot determine' answers", !!r1stats && r1stats.reduce((a, x) => a + x.count, 0) >= 1);
  await ctl("next_round");

  // --- Round 2: override with rubric sliders
  await ctl("start_timer");
  await sleep(3300);
  s = await state();
  await t1.call("/api/play/submit", { questionId: s.questions[0].id, answer: correct("prompt", null) });
  await ctl("close_round");
  await ctl("reveal");
  const subs = (await admin.call(`/api/admin/events/${eventId}/submissions?round=2`)).data;
  const alpha = subs.teams.find((t: any) => t.name === "Team Alpha");
  const sub = subs.submissions.find((x: any) => x.team_id === alpha.id);
  check("weak prompt scores low", Number(sub.auto_points) <= 4, `auto ${sub.auto_points}`);
  check("override needs a reason", (await admin.call(`/api/admin/submissions/${sub.id}`, { sliders: { context: 2, role: 0, task: 2, constraints: 1, format: 0 } }, "PATCH")).status === 400);
  const ov = await admin.call(`/api/admin/submissions/${sub.id}`, { sliders: { context: 2, role: 0, task: 2, constraints: 1, format: 0 }, reason: "named the audience verbally" }, "PATCH");
  check("override via sliders sets 5 points", ov.data.points === 5);
  check("team sees the overridden round score", (await state()).roundScores[1] === 5);
  check("non-admin cannot override", (await other.call(`/api/admin/submissions/${sub.id}`, { points: 20, reason: "x" }, "PATCH")).status === 403);
  await ctl("next_round");

  // --- Round 3: reset round
  await ctl("start_timer");
  await sleep(3300);
  s = await state();
  const r3k = await keysFor(s.questions);
  await t1.call("/api/play/submit", { questionId: s.questions[0].id, answer: correct("catch_error", r3k.find((x: any) => x.question_id === s.questions[0].id).key) });
  check("R3 answer counted", (await state()).roundScores[2] === 4);
  await ctl("reset_round");
  s = await state();
  check("reset clears the round and returns to intro", s.roundScores[2] === 0 && s.round.status === "intro");
  for (const a of ["start_timer"]) await ctl(a);
  await sleep(3300);
  await ctl("close_round");
  await ctl("reveal");
  await ctl("next_round");

  // --- Round 4: quality mark
  await ctl("start_timer");
  await sleep(3300);
  s = await state();
  const r4k = await keysFor(s.questions);
  for (const q of s.questions) await t1.call("/api/play/submit", { questionId: q.id, answer: correct("collab", r4k.find((x: any) => x.question_id === q.id).key) });
  await ctl("close_round");
  await ctl("reveal");
  const team1 = alpha.id;
  check("quality mark only 0–2", (await admin.call("/api/admin/adjustments", { teamId: team1, roundNo: 4, kind: "quality", points: 3 }, "PUT")).status === 400);
  check("quality mark only in Round 4", (await admin.call("/api/admin/adjustments", { teamId: team1, roundNo: 3, kind: "quality", points: 2 }, "PUT")).status === 400);
  await admin.call("/api/admin/adjustments", { teamId: team1, roundNo: 4, kind: "quality", points: 2, reason: "good note" }, "PUT");
  check("R4 = 18 + quality 2 = 20", (await state()).roundScores[3] === 20);
  await ctl("next_round");

  // --- Round 5 and finish
  await ctl("start_timer");
  await sleep(3300);
  await ctl("close_round");
  await ctl("reveal");
  await ctl("next_round");
  check("after R5 the event is finished", (await state()).event.status === "finished");

  // --- Tie-break: force Alpha and Beta level on 100 with manual adjustments
  for (const t of [team1, subs.teams.find((x: any) => x.name === "Team Beta").id]) {
    for (let n = 1; n <= 5; n++) await admin.call("/api/admin/adjustments", { teamId: t, roundNo: n, kind: "manual", points: 20, reason: "e2e tie" }, "PUT");
  }
  const det = (await admin.call(`/api/admin/events/${eventId}/tiebreak`, { action: "detect" })).data;
  const tie = det.ties.find((x: any) => x.position === 1);
  check("tie detected at position 1 (Alpha vs Beta on 100)", tie?.teams.length === 2 && tie.total === 100, JSON.stringify(det.ties));
  const st = await admin.call(`/api/admin/events/${eventId}/tiebreak`, { action: "start", teamIds: tie.teams.map((x: any) => x.id), questionId: "tb1" });
  check("tie-break starts", st.status === 200);
  check("only one tie-break at a time", (await admin.call(`/api/admin/events/${eventId}/tiebreak`, { action: "start", teamIds: tie.teams.map((x: any) => x.id), questionId: "tb2" })).status === 409);
  await sleep(3300);
  s = await state();
  check("tied team sees the tie-break question", !!s.tiebreak && s.tiebreak.content.mode === "number");
  check("bot-free team not in tie cannot answer", (await client().call("/api/play/tiebreak", { tiebreakId: st.data.id, answer: { value: 1 } })).status === 401);
  await t1.call("/api/play/tiebreak", { tiebreakId: st.data.id, answer: { value: 1950 } });
  await t2.call("/api/play/tiebreak", { tiebreakId: st.data.id, answer: { value: 1956 } });
  const dec = await admin.call(`/api/admin/events/${eventId}/tiebreak`, { action: "decide", tiebreakId: st.data.id });
  check("closest answer (1956) wins the tie-break", dec.data.ranked?.[0]?.teamId !== team1, JSON.stringify(dec.data.ranked?.map((r: any) => [r.rank, r.distance])));
  const lb = (await anon.call(`/api/leaderboard?code=${code}`)).data.rows;
  check("leaderboard: Beta 1st, Alpha 2nd after tie-break", lb[0].name === "Team Beta" && lb[1].name === "Team Alpha" && lb[0].position === 1 && lb[1].position === 2);
  check("announce winners", (await ctl("announce_winners")).status === 200 && (await state()).event.winnersAnnounced);

  // --- CSV
  const csv = await admin.call(`/api/admin/events/${eventId}/export?type=scores`);
  const text = String(csv.data);
  // text() drops a leading BOM, so check Excel's UTF-8 marker (EF BB BF) on the raw bytes.
  const rawRes = await fetch(`${B}/api/admin/events/${eventId}/export?type=scores`, {
    headers: { Cookie: [...admin.jar].map(([k, v]) => `${k}=${v}`).join("; ") },
  });
  const raw = Buffer.from(await rawRes.arrayBuffer());
  const bom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf;
  check("scores CSV: UTF-8 BOM + header", bom && text.replace(/^\uFEFF/, "").startsWith("position,team,captain_email") && csv.headers.get("content-type")!.includes("text/csv"));
  check("scores CSV leaves bots out by default", text.trim().split(/\r\n/).length === 3, `${text.trim().split(/\r\n/).length - 1} rows`);
  const csv2 = String((await admin.call(`/api/admin/events/${eventId}/export?type=submissions`)).data);
  check("submissions CSV has the override reason", csv2.includes("named the audience verbally"));
  check("non-admin cannot export", (await other.call(`/api/admin/events/${eventId}/export?type=scores`)).status === 403);

  // --- audit + team removal
  const audit = await rest(`audit_log?select=action,actor&event_id=eq.${eventId}`);
  check("audit log records overrides, resets and adjustments with admin email",
    ["override", "reset_round", "adjust_quality", "tiebreak_decide"].every((a) => audit.some((x: any) => x.action === a && x.actor === ADMIN_EMAIL)));
  check("admin removes a team", (await admin.call(`/api/admin/teams/${team1}`, undefined, "DELETE")).status === 200);
  check("removed team's device is signed out", (await t1.call("/api/play/state")).status === 401);
}

try {
  await main();
} catch (e) {
  check("script error", false, String(e));
} finally {
  await cleanup();
  const left = await rest(`admins?select=email&email=eq.${ADMIN_EMAIL}`);
  check("cleanup: temp admin + users + event deleted", Array.isArray(left) && left.length === 0);
}
for (const [st, n, x] of results) console.log(`${st}  ${n}${x ? "  (" + x + ")" : ""}`);
const fails = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
