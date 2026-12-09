---
name: test-automation
description: "Write and run Vitest unit and Function tests with mocked fetch, Playwright end-to-end tests on iPhone and Pixel viewports against netlify dev, and axe accessibility checks for the Miami Coffee Co. app. Use whenever code changes or a bug is fixed."
---

# Test automation

Plan: `docs/05-testing-and-accessibility.md`.

## Layout

```
tests/unit/        pickDrink, hours/open-now, allowlist, hmac, session
tests/functions/   each Function with fetch mocked
tests/e2e/         Playwright specs (devices: 'iPhone 15', 'Pixel 7')
```

`npm test` = Vitest. `npm run e2e` = Playwright against `netlify dev` (`webServer` in the config).

## Must-have cases

- `pickDrink`: one row per rule, boundaries (68/80/90), thunderstorm vs heat, morning vs afternoon, `null` weather, New York DST day.
- Allowlist: accepts `public/menu.json`, rejects `netlify.toml`, `public/sw.js`, `public/app.js`, `.claude/agents/x.md`, `../x`, `/etc/passwd`, `a\b`, 11 files.
- Signing: one changed byte, expired, wrong secret → invalid.
- `/api/weather`: good, 400 and timeout → always 200 with a pick and the right `Cache-Control`.
- `/api/agents*`: no cookie 401, bad Origin 403. Approve with moved `main` → 409 and **zero** GitHub writes.
- Chat stream with `ping`, unknown and `error` events → no crash.
- e2e: home renders. Weather failure still shows a pick. Offline reload works. Console sign-in → chat → proposal → Reject (no GitHub call) / Approve (one call).
- axe on Home, Menu, Visit, Console sign-in, chat, proposal.

## Rules

- No real network in tests: mock Open-Meteo, Anthropic and GitHub.
- A bug fix comes with a test that failed before it.
- Tests and test config are **not** console-editable. They change through Claude Code with review.
