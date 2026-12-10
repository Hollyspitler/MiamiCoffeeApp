# Knowledge folders

Each agent in `.claude/agents/` has a folder here. Agents read **every file in their own folder before answering** and prefer it over memory (see the "Before you answer" section in each agent file).

- `docs/` holds reference notes taken from official documentation. Each note lists its source links and the date checked.
- `examples/` holds two or three small worked examples. Every `.mjs` example is runnable and was run on 2026-12-09.

## Run the examples

```bash
cd knowledge
npm install          # dev-only: Ajv, jsdom, smol-toml, Playwright, axe, PGlite, supabase-js (not part of the deployed app)
npm run examples     # all Node examples
npm run examples:e2e # plus the Playwright phone-viewport suite (needs a browser: `npx playwright install`, or Chrome)
```

Last run 2026-12-09, after the Supabase Auth changes (D8–D10): **34/34 Node examples passed**. The Playwright suite (14 tests on iPhone 13 and Pixel 7 viewports) passed earlier the same day and was not rerun.

Network note: this session couldn't reach Playwright's browser CDN, so the Playwright suite runs on the installed Google Chrome (`channel: "chrome"`) with iPhone 13 and Pixel 7 viewports rather than WebKit. USDA FoodData Central examples use responses in FDC's documented shape (no key, no network).

## Folders

| Agent | Name | Reference notes | Worked examples |
|---|---|---|---|
| [`orchestrator`](orchestrator/) | Naomi | 2 | 3 |
| [`agent-builder`](agent-builder/) | Theo | 2 | 2 |
| [`software-architect`](software-architect/) | Inés | 2 | 2 |
| [`netlify-engineer`](netlify-engineer/) | Dario | 2 | 3 |
| [`security-engineer`](security-engineer/) | Vera | 3 | 3 |
| [`frontend-engineer`](frontend-engineer/) | Leo | 2 | 3 |
| [`pwa-mobile-engineer`](pwa-mobile-engineer/) | Kai | 3 | 3 |
| [`agent-console-engineer`](agent-console-engineer/) | Nadia | 3 | 3 |
| [`menu-data-nutrition`](menu-data-nutrition/) | Rafa | 3 | 3 |
| [`food-labeling-compliance`](food-labeling-compliance/) | Hollyspitler | 3 | 3 |
| [`ui-designer-apple-liquid-glass`](ui-designer-apple-liquid-glass/) | Sable | 2 | 3 |
| [`ux-designer-apple-hig`](ux-designer-apple-hig/) | Wren | 2 | 4 |
| [`qa-engineer`](qa-engineer/) | Omar | 2 | 2 |
| [`supabase-auth-engineer`](supabase-auth-engineer/) | Tomás | 11 | 3 (+ `profiles.sql` and the gate in `lib/`) |
| [`coffee-business-advisor`](coffee-business-advisor/) | Lucía | 3 | 3 |
