# Playwright: config, devices, local server, browsers

Sources (checked 2026-12-09):
- Emulation: https://playwright.dev/docs/emulation
- Web server: https://playwright.dev/docs/test-webserver
- Browsers: https://playwright.dev/docs/browsers

## Phone projects

```js
import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  projects: [
    { name: "Mobile Safari", use: { ...devices["iPhone 13"] } },  // WebKit
    { name: "Mobile Chrome", use: { ...devices["Pixel 7"] } },
  ],
});
```

- A device descriptor sets user agent, viewport/screen, `isMobile` (respects the meta viewport tag, enables touch events) and `hasTouch`. Override any property **after** spreading the descriptor.
- Emulation options (global `use`, per-file `test.use`, or `browser.newContext`): `locale`, `timezoneId`, `colorScheme` (`light`/`dark`/`no-preference`), `reducedMotion` (`reduce`/`no-preference`), `offline`.
- **Set `timezoneId: "America/New_York"`** so the shop-day key for "sold out today" is tested in shop time. Timezone and locale affect the browser only. Set `TZ` for the test runner process if unit code depends on it.
- `offline: true` covers navigations, `fetch()`, XHR and WebSockets.

## Local server (`webServer`)

```js
webServer: { command: "netlify dev --port 8888", url: "http://localhost:8888", reuseExistingServer: true, timeout: 60_000 },
use: { baseURL: "http://localhost:8888" },
```

- `url` must answer 2xx, 3xx, 400, 401, 402 or 403 before tests start. `port` is deprecated, so use `url`. `timeout` defaults to 60,000 ms. `stdout: "pipe"` shows server output.
- With `baseURL`, `page.goto("/")` resolves against it.

## Browsers

- `npx playwright install` downloads Playwright's browsers.
- Branded Chrome: `{ ...devices["Desktop Chrome"], channel: "chrome" }` uses the Chrome installed on the machine.
- **Safari:** Playwright can't drive branded Safari. Use its **WebKit** build, closest on macOS. WebKit is still not real iOS Safari, so install checks stay on a real iPhone (`real-device-testing`).

In this session, Playwright's browser download host was blocked, so `examples/e2e` runs the iPhone 13 and Pixel 7 **viewports** on the installed Google Chrome (`channel: "chrome"`). In CI, add a real WebKit project.
