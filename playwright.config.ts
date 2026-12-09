import { defineConfig } from "@playwright/test";

// UI tests: the solo demo flow at phone, tablet and projector sizes, with axe checks and screenshots.
// Needs the dev server (npm run dev) and .env.local. Run: npm run test:ui
export default defineConfig({
  testDir: "tests/ui",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "tests/ui/.results",
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: "projector", use: { viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
