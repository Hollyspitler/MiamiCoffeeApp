// Playwright config for the e2e example: phone viewports, Miami time zone, local server.
// Run (from this folder): npm i -D @playwright/test @axe-core/playwright && npx playwright test
// On a machine with Playwright's own browsers, drop `channel: "chrome"` and add a WebKit project for Safari.
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.mjs/,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173",
    timezoneId: "America/New_York",
    locale: "en-US",
  },
  webServer: {
    command: "node serve.mjs",
    url: "http://localhost:4173",
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    // iPhone viewport/touch/UA, but rendered by installed Google Chrome (no WebKit download needed here).
    { name: "iphone-size", use: { ...devices["iPhone 13"], browserName: "chromium", channel: "chrome" } },
    { name: "pixel", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
});
