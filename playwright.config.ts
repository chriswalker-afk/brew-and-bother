import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [["list"], ["json", { outputFile: "artifacts/browser-results.json" }]],
  use: { baseURL: "http://127.0.0.1:4173", browserName: "chromium", deviceScaleFactor: 1, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "npm run preview", url: "http://127.0.0.1:4173", reuseExistingServer: false, timeout: 15_000 },
  projects: [
    { name: "1440x900", use: { viewport: { width: 1440, height: 900 } } },
    { name: "1280x720", use: { viewport: { width: 1280, height: 720 } } },
    { name: "1024x768", use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
    { name: "844x390", use: { viewport: { width: 844, height: 390 }, hasTouch: true } },
    { name: "390x844", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
