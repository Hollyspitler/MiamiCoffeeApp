# Knowledge folders

Each agent in `.claude/agents/` has a folder here. Agents read **every file in their own folder before answering** and prefer it over memory (see the "Before you answer" section in each agent file).

- `docs/` holds reference notes taken from official documentation. Each note lists its source links and the date checked.
- `examples/` holds two or three small worked examples. Every `.mjs` example is runnable and was run on 2026-12-09.

## Run the examples

```bash
cd knowledge
npm install          # dev-only: jsdom, smol-toml, Playwright, axe (not part of the deployed app)
npm run examples     # all Node examples
npm run examples:e2e # plus the Playwright phone-viewport suite (needs a browser: `npx playwright install`, or Chrome)
```

Last run 2026-12-09: **30/30 passed** (29 Node examples + the Playwright suite of 10 tests on iPhone 13 and Pixel 7 viewports).

Network note: this session couldn't reach api.open-meteo.com or Playwright's browser CDN, so weather examples use responses in Open-Meteo's documented shape, and the Playwright suite ran on the installed Google Chrome (`channel: "chrome"`) rather than WebKit.

## Folders

| Agent | Reference notes | Worked examples |
|---|---|---|
| [`orchestrator`](orchestrator/) | 2 | 3 |
| [`agent-builder`](agent-builder/) | 2 | 2 |
| [`software-architect`](software-architect/) | 2 | 2 |
| [`netlify-engineer`](netlify-engineer/) | 2 | 3 |
| [`security-engineer`](security-engineer/) | 3 | 3 |
| [`frontend-engineer`](frontend-engineer/) | 2 | 3 |
| [`pwa-mobile-engineer`](pwa-mobile-engineer/) | 3 | 3 |
| [`open-meteo-integration`](open-meteo-integration/) | 3 | 3 |
| [`agent-console-engineer`](agent-console-engineer/) | 3 | 3 |
| [`ui-designer-apple-liquid-glass`](ui-designer-apple-liquid-glass/) | 2 | 3 |
| [`ux-designer-apple-hig`](ux-designer-apple-hig/) | 2 | 4 |
| [`qa-engineer`](qa-engineer/) | 2 | 2 |
| [`coffee-business-advisor`](coffee-business-advisor/) | 3 | 3 |
