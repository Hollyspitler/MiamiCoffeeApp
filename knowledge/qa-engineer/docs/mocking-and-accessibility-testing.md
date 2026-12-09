# Mocking APIs and automated accessibility checks

Sources (checked 2026-12-09):
- Mock APIs: https://playwright.dev/docs/mock
- Accessibility testing: https://playwright.dev/docs/accessibility-testing

## Mock our Functions, never hit real services

```js
await page.route("**/api/availability", (route) =>
  route.fulfill({ json: { date: "2026-12-09", items: { "cold-brew": { soldOut: true } } } }));
await page.route("**/api/availability", (route) => route.fulfill({ status: 500, body: "boom" })); // failure path
await page.route("**/api/availability", (route) => route.abort());                               // network error
```

- `route.fulfill({ json })` replaces the response. `route.fetch()` gets the real response so you can patch it.
- Glob patterns match URLs (`**/api/availability`).
- Register routes **before** `page.goto`.
- Mock Anthropic, GitHub, USDA FoodData Central and Netlify Blobs at the Function level in unit tests (mocked `fetch`). In e2e, mock our own `/api/*`.

## axe with Playwright

```js
import AxeBuilder from "@axe-core/playwright";
const results = await new AxeBuilder({ page })
  .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  .analyze();
expect(results.violations).toEqual([]);
```

- `withTags` limits rules to WCAG A/AA. `include(selector)` scans one region. `exclude(selector)` skips an element **and all its descendants for every rule**, so use it sparingly.
- Wait for dynamic content (the menu cards, the sold-out badge, the chat reply, the proposal card) to appear before `analyze()`.
- Playwright's guide: "many accessibility problems can only be discovered through manual testing." Keep the VoiceOver and TalkBack passes.
- Add one **negative** test (inject a known violation and expect it) so a silently broken scan can't pass. See `examples/e2e/home.spec.mjs`.
