// Live E2E of solo demo mode via the app's API: plays all 5 rounds against the bots and checks the final result.
// Reads answer keys with the service role only to answer correctly, and deletes its demo event at the end.
// Run with the dev server up: node --env-file=.env.local tests/e2e/demo-run.mjs
const B = "http://localhost:3000";
const U = process.env.NEXT_PUBLIC_SUPABASE_URL, S = process.env.SUPABASE_SERVICE_ROLE_KEY;
let cookie = "";
const results = [];
const check = (name, ok, extra = "") => { results.push([ok ? "PASS" : "FAIL", name, extra]); };
async function call(path, json, method = json ? "POST" : "GET") {
  const r = await fetch(B + path, { method, headers: { Origin: B, "Content-Type": "application/json", Cookie: cookie }, body: json ? JSON.stringify(json) : undefined });
  const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
  return { status: r.status, data: await r.json().catch(() => null) };
}
const rest = (q) => fetch(`${U}/rest/v1/${q}`, { headers: { apikey: S, Authorization: `Bearer ${S}` } }).then((r) => r.json());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function correct(kind, key) {
  switch (kind) {
    case "human_or_ai": return { choice: key.truth, confidence: "high" };
    case "prompt": return { text: "You are an experienced Computer Science educator. Design a 10-minute interactive classroom activity to teach singly and doubly linked lists to first-year B.Tech engineering students who already know arrays but are beginners in data structures. Use simple language, avoid code, and include three quick check-for-understanding questions. Present the output as a structured lesson plan with headings, a timeline and bullet points." };
    case "catch_error": return { sentences: key.wrong, reason: key.reason };
    case "collab": return { card: key.card, justification: key.justification, risks: [key.validRisks[0]], note: "E2E test note" };
    case "ethics": return { verdict: key.verdict, justification: key.justification };
  }
}

const start = await call("/api/demo", { name: "E2E Testers" });
check("create demo", start.status === 200, JSON.stringify(start.data));
const code = start.data.code;
let s = (await call("/api/play/state")).data;
const eventId = s.event.id;
check("demo flags", s.event.isDemo && s.event.soloDemo && s.round.status === "intro", `${s.round.status}`);

const expected = { 1: 20, 2: 20, 3: 20, 4: 18, 5: 20 };
for (let n = 1; n <= 5; n++) {
  await call("/api/demo/advance", { action: "start" });
  await sleep(3300); // 3-2-1 countdown
  s = (await call("/api/play/state")).data;
  check(`R${n} open`, s.round.phase === "open" && s.questions.length > 0, `${s.round.phase}, ${s.questions.length} q`);
  const keys = await rest(`answer_keys?select=question_id,key&question_id=in.(${s.questions.map((q) => q.id).join(",")})`);
  for (const q of s.questions) {
    const k = keys.find((x) => x.question_id === q.id).key;
    const r = await call("/api/play/submit", { questionId: q.id, answer: correct(q.kind, k) });
    if (r.status !== 200) check(`R${n} submit ${q.id}`, false, JSON.stringify(r.data));
  }
  if (n === 1) {
    const q = s.questions[0];
    const dup = await call("/api/play/submit", { questionId: q.id, answer: { choice: "cannot", confidence: "low" } });
    check("duplicate answer scored once", dup.status === 200 && dup.data.duplicate === true && dup.data.feedback.points === 2);
    const wrongRound = await call("/api/play/submit", { questionId: "r5q1", answer: { verdict: "reject", justification: "j1" } });
    check("answer to another round rejected", wrongRound.status === 409, wrongRound.data?.error);
    const bad = await call("/api/play/submit", { questionId: q.id, answer: { choice: "maybe" } });
    check("malformed answer rejected", bad.status === 400);
  }
  const done = await call("/api/play/complete-round", { roundNo: n });
  if (n === 1) check("R1 speed bonus (fast, 8/8)", done.data.bonus === 4, `bonus=${done.data.bonus}`);
  s = (await call("/api/play/state")).data;
  check(`R${n} score`, s.roundScores[n - 1] === expected[n], `got ${s.roundScores[n - 1]}, want ${expected[n]}`);
  await call("/api/demo/advance", { action: "next" });
  const lb = (await call(`/api/leaderboard?code=${code}`)).data;
  const bots = lb.rows.filter((r) => r.name !== "E2E Testers");
  const botAvg = bots.reduce((a, b) => a + b.rounds[n - 1], 0) / bots.length;
  check(`R${n} all 8 bots scored`, bots.length === 8 && bots.every((b) => b.rounds[n - 1] > 0), `bot avg ${botAvg.toFixed(1)}/20`);
  if (n === 1) {
    const late = await call("/api/play/submit", { questionId: "r1q1", answer: { choice: "ai", confidence: "low" } });
    check("answer after round closed rejected", late.status === 409, late.data?.error);
  }
}
s = (await call("/api/play/state")).data;
check("final: finished + winners announced", s.event.status === "finished" && s.event.winnersAnnounced);
const lb = (await call(`/api/leaderboard?code=${code}`)).data;
const me = lb.rows.find((r) => r.name === "E2E Testers");
check("final total 98 and position 1", me.total === 98 && me.position === 1, `total ${me.total}, pos ${me.position}`);
check("leaderboard hides emails/answers", !JSON.stringify(lb).includes("captain_email") && !JSON.stringify(lb).includes('"answer"'));
const del = await fetch(`${U}/rest/v1/events?id=eq.${eventId}`, { method: "DELETE", headers: { apikey: S, Authorization: `Bearer ${S}` } });
check("cleanup: demo event deleted", del.ok);
for (const [st, n, x] of results) console.log(`${st}  ${n}${x ? "  (" + x + ")" : ""}`);
const passed = results.filter(([st]) => st === "PASS").length;
console.log(`${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
