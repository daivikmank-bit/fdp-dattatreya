import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SHOTS = "tests/ui/screenshots";
const U = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const S = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const codes: string[] = [];

/** Serious and critical axe violations, as readable lines. Waits for entrance animations first (mid-fade colours are not real). */
async function axe(page: Page) {
  await page.waitForTimeout(600);
  await page
    .waitForFunction(() => document.getAnimations().every((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      return a.playState !== "running" || !Number.isFinite(end) || end > 3000; // ignore ambient/looping animations
    }), undefined, { timeout: 3000 })
    .catch(() => {});
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  return r.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n").pop()?.trim() ?? ""} :: ${n.html.slice(0, 120)}`).join(" | ")}`);
}

/** No element may stick out sideways (the classic phone layout bug). */
async function noHorizontalScroll(page: Page) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(w, "page scrolls sideways").toBeLessThanOrEqual(1);
}

test.afterAll(async () => {
  // Delete the demo events this run created (rounds, teams and submissions cascade).
  for (const code of codes) {
    const r = await fetch(`${U}/rest/v1/events?code=eq.${code}`, { method: "DELETE", headers: { apikey: S, Authorization: `Bearer ${S}` } });
    console.log(`cleanup ${code}: ${r.status}`);
  }
});

test("landing page", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /demo/i }).first()).toBeVisible();
  await noHorizontalScroll(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-landing.png`, fullPage: true });
});

test("solo demo: join, Round 1 question, answer, projector", async ({ page, context }, info) => {
  // The demo is limited to 5 starts per address per 10 minutes; give each run its own (local dev trusts this header).
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.77.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
  await page.goto("/demo");
  await page.getByLabel("Your team name").fill(`UI ${info.project.name}`);
  await page.getByRole("button", { name: "Start demo" }).click();
  await Promise.race([
    page.waitForURL(/\/play\/[A-Z0-9]{6}/),
    page.locator("main p[role=alert]").waitFor().then(async () => { throw new Error("demo start failed: " + (await page.locator("main p[role=alert]").textContent())); }),
  ]);
  const code = page.url().match(/\/play\/([A-Z0-9]{6})/)![1];
  codes.push(code);

  // Round intro
  const start = page.getByRole("button", { name: "Start round 1" });
  await expect(start).toBeVisible();
  await noHorizontalScroll(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-r1-intro.png` });

  // Question (after the countdown)
  await start.click();
  const lock = page.getByRole("button", { name: "Lock in answer" });
  await expect(lock).toBeVisible({ timeout: 15_000 });
  await noHorizontalScroll(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-r1-question.png` });

  // Answer it and see feedback
  await page.getByRole("button", { name: /AI/ }).first().click();
  await page.getByRole("button", { name: "Very" }).click();
  await lock.click();
  await expect(lock).toBeHidden({ timeout: 10_000 });
  await noHorizontalScroll(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-r1-feedback.png` });

  // Projector view of the same event
  const screen = await context.newPage();
  await screen.goto(`/screen/${code}`);
  await expect(screen.getByText(code).first()).toBeVisible({ timeout: 15_000 });
  await screen.waitForTimeout(1500);
  await noHorizontalScroll(screen);
  expect(await axe(screen)).toEqual([]);
  await screen.screenshot({ path: `${SHOTS}/${info.project.name}-projector.png` });
});

test("reduced motion: no running animations", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "checked once");
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.waitForTimeout(1000);
  const running = await page.evaluate(() =>
    document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration ?? 0) > 50).length,
  );
  expect(running).toBe(0);
  await ctx.close();
});
