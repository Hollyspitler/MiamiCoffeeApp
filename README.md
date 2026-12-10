# Miami Coffee Shop Menu

The installable website and digital menu for Miami Coffee Co. (English, Spanish and Haitian Creole), the showcase for **MenuGuard AI**, plus the **Agent Console**, where admins chat with the AI expert team and approve menu changes. It runs on Netlify: static files plus Netlify Functions, with no other server.

- **Customers** open the menu on their phone, install it to the home screen, and use it offline. Every item shows its price, calories (FDA formats, "(est.)" until confirmed), allergens in words, sizes and options. Search understands plain language in both languages ("dairy-free drinks under 200 calories", "bebidas sin lácteos menos de 200 calorías").
- **Pages:** Home (hero, open-now label in Miami time, today's special), Menu, Ask (an on-device concierge that answers only from the menu and never says "safe"), Visit us, Our story, Catering ("Colada for the office"), Cafecito Club, and "For café owners: Powered by MenuGuard AI" (sourced stats, savings calculator, pricing, demo form). Proposed as D12 ([ADR 0012](docs/decisions/0012-brand-site-menuguard-and-growth-agents.md)).
- **Allergy Safe Mode:** "I have an allergy" on every page; the customer picks from the nine major allergens, saved only on their phone. The menu hides items with those allergens in the recipe, keeps "may contain" items with an "ask staff" warning, checks every option and swap (almond milk = tree nuts), and offers an allergy card in three languages.
- **Placeholders** (order link, address, hours, owner story, photos, allergen review dates…) are listed in [`docs/placeholders.md`](docs/placeholders.md).
- **Anyone** can register at `/console/` (email and password, or Continue with Google) through Supabase Auth, but only a **`super_admin`** (set by the owner in SQL) gets in: to chat with the agents, attach photos, mark items sold out for today, estimate nutrition from USDA FoodData Central, and run long jobs.
- **A `super_admin`** approves proposals. Every console Function checks the Supabase access token and the role on every request. Approve commits `data/menu.json` (and any menu photo) to `main`, and Netlify redeploys. The console can't change code, config or anything outside the menu file and menu photos.

**Going live:** follow [`docs/setup.md`](docs/setup.md). The starter menu's items, prices and nutrition are placeholders; confirm them before opening.

## Layout

| Path | What it is |
|---|---|
| `data/menu.json`, `data/menu.schema.json` | The menu (single source of truth) and its JSON Schema |
| `data/site.json` | Shop details: order link, address, hours, emails, MenuGuard plans (`null` = placeholder) |
| `src/index.html` | Page template; the build writes `public/index.html` with schema.org JSON-LD |
| `public/` | The customer site (`js/app.js`, `js/menu-core.js` incl. Allergy Safe Mode, `js/concierge.js`, `js/site-core.js`, `js/site-strings.js`, `styles.css`, `images/placeholders/`, manifest, icons) and the console (`public/console/`) |
| `src/sw.js` | Service worker source; the build writes `public/sw.js` with a versioned cache name |
| `netlify/functions/` | Functions: `/api/me`, availability, agent list and chat (streaming), proposals and approve, photo uploads, nutrition estimate, background jobs |
| `netlify/functions/_lib/` | Shared server code: `auth.mjs` (Supabase token and role check), validation, operations, signed proposals, GitHub, Claude, USDA, Blobs |
| `scripts/` | `build.mjs` (also bundles supabase-js and writes the console config), `serve.mjs` (local server), `validate-menu.mjs`, `make-icons.mjs`, `validate_team.py` |
| `tests/unit/`, `tests/e2e/` | Node unit tests and Playwright end-to-end tests; `tests/fakes.mjs` fakes GitHub, Claude and USDA |
| `docs/` | Design docs 01–05, the team roster, and setup |
| `.claude/`, `knowledge/` | The AI expert team (see `CLAUDE.md`) |

## Commands

```bash
npm install
```

```bash
npm run build
```

Validates the menu (the build fails on errors), copies it to `public/data/`, bundles the agent prompts for the Functions, and writes `public/sw.js`.

```bash
npm run serve
```

Runs the app at http://localhost:4173 with the real Function code but **fake** GitHub, Claude, USDA and Supabase and in-memory storage, so nothing leaves your computer. Local accounts: `owner@local.test` (super_admin) and `staff@local.test` (user), password `local-password-1`. Sign-up and reset emails are printed in the terminal. These exist only on the local server.

```bash
npm test
```

Builds, then runs the unit tests: menu display rules, search, validation, the content-only allowlist, signed and expiring proposals, the Supabase token and role check (401/403/503 on every console Function), and every Function against the fakes.

```bash
npm run test:e2e
```

Playwright on an emulated iPhone and Pixel: browsing, the item sheet, search, Spanish, offline, the update prompt, the console flows (sign-up with email confirmation, log in/out, forgot/reset, Continue with Google, no access for regular users, propose and approve), and axe accessibility scans (WCAG 2.2 AA). If Playwright's own browser isn't installed, point it at one you have: `PW_CHROMIUM=/path/to/chromium npm run test:e2e`.

Supabase setup, env vars and the first admin: `docs/setup.md`. The database migration: `supabase/migrations/0001_profiles.sql`.

## Live demo and weather (for presentations)

`#demo` (More, the footer and the MenuGuard page link to it) runs the MenuGuard flow end to end with scripted agents, no keys, no cost and no commit; see `docs/demo.md` for the presenter script. `GET /api/weather` feeds the Home weather widget (free NWS API, optional `NWS_USER_AGENT`); locally it uses a fake NWS, and `POST /__weather?temp=64&forecast=Light%20Rain` or `?fail=1` changes it. Screenshots: `PW_CHROMIUM=... node scripts/pitch-screenshots.mjs` writes `demo-screenshots/21-*.png` to `36-*.png`.
