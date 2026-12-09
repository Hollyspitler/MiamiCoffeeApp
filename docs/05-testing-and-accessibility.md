# 5. Testing and accessibility

## What to test

| Layer | Tool | Covers |
|---|---|---|
| Menu data | Ajv (JSON Schema 2020-12) + semantic checks + `node:test` | `data/menu.json` is valid, with no contradictions. Runs in every build |
| Display logic | Vitest / `node:test` | Price, calorie and caffeine formatting per size and option, estimated labels, sold-out merge, filters |
| Functions | Vitest + mocked `fetch` | availability, the token + role check (`requireSuperAdmin`), chat streaming, jobs, nutrition, approve |
| Database (RLS) | PGlite (in-process Postgres) or `supabase test db` with pgTAP | `profiles` grants, RLS, the guard trigger and the sign-up trigger |
| End-to-end | Playwright (phone viewports) + axe | Browse, search, filter, language switch, offline, sign-in flows (Supabase mocked), console flow |
| Real devices | iPhone + Android | Install, offline, VoiceOver, TalkBack |

## 1. Menu data validates against the schema

Already working in `docs/samples/` (run 2026-12-09):

- `node validate-menu.mjs` → **VALID** (4 items), with warnings for estimated nutrition and options that break an item's diet tag.
- `npm test` → **14/14** negative tests pass: vegan+milk, dairy-free+milk, gluten-free+wheat, nut-free+tree-nut "may contain", unknown allergen ("nuts"), missing Spanish, fractional cents, non-integer calories, confirmed nutrition without who/when, USDA estimate without FDC ids, photo outside `/images/menu/`, missing Spanish alt, tax-included prices, and typo'd fields.

In the app: run the same validator **in the build** (fails the deploy), **at proposal** and **at Approve** (doc 04).

## 2. Prices, calories and caffeine display correctly

Table-driven unit tests:

| Case | Expected |
|---|---|
| Single size, 70 cal | "70 Cal" |
| Two sizes, 210 / 270 | "210/270 Cal" (FDA slash format) |
| Three sizes, 60 / 80 / 120 | "60-120 Cal" (FDA range format) |
| Price 5.5 | "$5.50" in EN and ES (`Intl.NumberFormat`, USD) |
| Oat milk on 16 oz (+$0.75, +15 cal) | "$7.25 · 285 Cal" |
| Almond milk option | Shows "contains tree nuts" next to the option |
| `nutritionSource.status = estimated` | "≈ 210 Cal (est.)" and an explanation link. **Never shown as confirmed** |
| Caffeine with extra shot | Base + 64 mg |
| Sold out today (Blobs) over `available` (JSON) | "Sold out today" badge, not orderable-looking, still listed |
| Seasonal window passed | Hidden, or "Back soon" per design |
| Calories not FDA-rounded in JSON | Build warning (validator) |
| Menu statements present | "2,000 calories a day…" and "Additional nutrition information available upon request." in EN and ES |
| Tax line | "Prices don't include sales tax (7% in Miami-Dade)" |

## 3. Search and filters

- Parser unit tests (EN and ES): "dairy-free drinks under 200 calories" → `{diet:[dairy-free], category:drinks, maxCal:200}`. "bebidas sin lácteos menos de 200 calorías" gives the same. "iced vegan" → `{temp:iced, diet:[vegan]}`. Unknown words fall through to text search.
- Filter tests on the sample menu (`docs/samples/search-filter.mjs`, **5/5 pass**): "dairy-free drinks under 200 calories" → **cold brew only** (12/16/24 oz: 60/80/120 Cal). At 220, the **lavender latte's 12 oz (210 Cal)** joins. "iced vegan" → lavender latte and cold brew. "guayaba" (no accent needed) → the pastelito.
- **Any size counts.** Results say which sizes qualify.
- e2e: typing, chips and sliders update results, the result count is announced (`aria-live="polite"`), and "no results" suggests removing a filter.

## 4. Offline and updates (e2e + real devices)

- Load once → `context.setOffline(true)` → reload → the menu and cached photos render. Availability shows "may be out of date".
- Change `menuVersion` → new `sw.js` → "Menu updated — tap to refresh" appears, and tapping shows the new item.
- Never-cached routes: `/api/agents/*`, `/api/nutrition/*`, `/console/*` and every request to `https://<ref>.supabase.co` hit the network even when a cache exists. The service worker doesn't intercept Supabase requests at all.

## 5. Agent Console tests

- Approve without `aal2` (D11) returns 403 `mfa_required` and makes **zero GitHub calls**. See section 6 for every auth case.
- A proposal that breaks the schema (e.g. a vegan item with milk) gets an **error back to the agent** and no approve card.
- An approve with a tampered file, an expired signature or a moved `main` → rejected (409 for moved `main`), with no writes.
- Code-path proposals (`public/app.js`) are rejected by the allowlist.
- The 429 from rate limits is shown kindly ("Too many messages — wait a minute").
- Background job: 202 → polling → result. Retries don't duplicate work.

## 6. Sign-in, roles and RLS tests (D8–D11)

All **planned**; none exist in code yet. The design is in doc 04 ("The per-request check every console Function runs"). Tests never use a real Supabase project, a real Google account or any secret: tokens are signed in the test with a throwaway ES256 key pair, and the JWKS, Auth and REST endpoints are mocked.

### 6.1 Unit: `requireSuperAdmin` (Vitest, mocked `fetch`)

Set up: generate an ES256 key pair in the test, serve its public JWK from a mocked `https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`, mint tokens with `iss`, `aud: "authenticated"`, `role: "authenticated"`, `sub`, `exp`, `aal`, and mock `GET /rest/v1/profiles?select=role&id=eq.<sub>` per case.

| Case | Expected |
|---|---|
| No `Authorization` header | **401**, no REST call, no Claude/GitHub/USDA call |
| `Authorization: Basic …` or a malformed token | **401** |
| Expired token (`exp` in the past) | **401** |
| Bad signature (signed with another key, or one byte flipped) | **401** |
| `alg: HS256` token / `alg: none` | **401** |
| Wrong `iss` (another project) or `aud` | **401** |
| `role: "anon"` token, or `is_anonymous: true` | **401** |
| Valid token, profile `role = 'user'` | **403**, body says no access, no paid API call |
| Valid token, no profile row (deleted user) | **403** |
| Valid token, `role = 'super_admin'` | Passes; returns `{ userId, aal }` |
| `user_metadata.role = 'super_admin'` but profile says `user` | **403** (metadata is never trusted) |
| **Role demoted between requests:** request 1 with `super_admin` passes, the mock then returns `user`, request 2 with the **same token** | Request 2 → **403** |
| REST lookup fails (500 or network error) | **503**, fail closed |
| POST with `Origin: https://evil.example`, or no `Origin` | **403** before the token is even read |
| GET `/api/availability` with no token | **200** (public) |
| Approve with `aal: "aal1"` super_admin | **403 `mfa_required`**, zero GitHub calls |
| Approve with `aal: "aal2"` super_admin + valid HMAC | Proceeds to validation |
| Proposal HMAC made with a different `PROPOSAL_SIGNING_SECRET`, or expired | Rejected, zero GitHub calls |
| Background job started by a `user` | 202 (platform), job record says `unauthorized`, no Claude call |
| Logs | Never contain the `Authorization` header, a token or an email address |

### 6.2 Database: `profiles` RLS and grants

Run the real migration SQL against PGlite in Node (fast, no Docker) with a small `auth` stub: an `auth.users` table, `anon` and `authenticated` roles, and `auth.uid()` reading `request.jwt.claims` like Supabase does. **To verify:** that PGlite supports `set role` well enough; if not, run the same cases with `supabase test db` and pgTAP, which Supabase documents (https://supabase.com/docs/guides/database/testing, accessed 2026-12-09).

| Case (as role) | Expected |
|---|---|
| Insert into `auth.users` (as postgres) | Trigger creates a `profiles` row with `role = 'user'`, even when `raw_user_meta_data` says `{"role":"super_admin"}` |
| `authenticated` as user A: `select * from profiles` | Only A's row |
| `authenticated` as A: select B's row by id | Empty result |
| `anon`: `select * from profiles` | Error or empty (no grant) |
| `authenticated` as A: `update profiles set role = 'super_admin' where id = A` | **Fails** (permission denied, 42501) |
| Same update, after someone mistakenly re-adds a table-level `update` grant | Still fails: guard trigger raises |
| `authenticated` as A: `insert into profiles (id, role) values (A2, 'super_admin')` | Fails |
| `authenticated` as A: `delete from profiles where id = A` | Fails |
| `postgres` (SQL editor): set A to `super_admin`, then back to `user` | Both succeed |
| Default privileges check | `has_table_privilege('authenticated','public.profiles','UPDATE')` is false; same for INSERT, DELETE, TRUNCATE |
| `role = 'admin'` (not in the check list) as postgres | Fails the `check` constraint |
| Security definer helpers | None in `public` or any schema exposed over the Data API |

### 6.3 End-to-end (Playwright, Supabase mocked with `page.route`)

Mock `https://<ref>.supabase.co/auth/v1/**` and `/rest/v1/**` (https://playwright.dev/docs/mock). No real emails are sent.

1. **Sign up → confirm → log in:** fill email + password → "Check your email" (same text whether or not the address exists) → open the mocked `token_hash` confirmation link → signed in → log out → log in with the password.
2. **Forgot password:** request a reset → generic "If an account exists, we sent a link" → open the mocked link → `PASSWORD_RECOVERY` → set a new password → signed in.
3. **Continue with Google:** the button is present, labelled "Continue with Google", and clicking it navigates to `https://<ref>.supabase.co/auth/v1/authorize?provider=google…` with `code_challenge` and `code_challenge_method` parameters (PKCE; exact value **to verify** against the vendored supabase-js) and a `redirect_to` on the allow-list. Stop there (route fulfilled with a mock); never reach Google.
4. **A `user` signs in:** sees "You don't have access to the Agent Console", **no Agents list, no chat box, no Approve**. Calling `/api/agents` directly from the page returns 403.
5. **A `super_admin` signs in:** sees the Agents page, sends a chat message, gets a proposal card, enters the authenticator code (mocked `mfa.challengeAndVerify` → `aal2` token), clicks Approve → success state.
6. **super_admin without a factor or at `aal1`:** Approve asks for the authenticator code first and doesn't call the approve Function until `aal2`.
7. **Log out:** the session is removed from storage (no `sb-` key left), the console returns to the sign-in screen, and the Back button doesn't show console data. The button uses `signOut({ scope: 'local' })`.
8. **Expired session:** a 401 from any Function returns the user to sign-in with a short message and keeps nothing on screen.
9. **CSP:** no console errors for CSP violations on sign-in, Google redirect start, chat and Approve; requests go only to our origin and `https://<ref>.supabase.co`.

### 6.4 Accessibility of the sign-in forms

- Every field has a visible `<label>`. `autocomplete="email"`, `autocomplete="current-password"` on log-in and `autocomplete="new-password"` on sign-up and reset, so password managers work (WCAG 2.2 3.3.8 Accessible Authentication: no cognitive test; paste and password managers allowed).
- A show/hide password toggle is a `<button>` with `aria-pressed` and a text label.
- Errors appear as text next to the field, linked with `aria-describedby`, and are announced (`role="alert"` or an `aria-live` region). Focus moves to the first field in error. Colour is never the only signal.
- The authenticator-code field uses `inputmode="numeric"`, `autocomplete="one-time-code"` and a clear label ("6-digit code from your authenticator app").
- The Google button follows Google's branding (text "Continue with Google", standard "G" logo) (https://developers.google.com/identity/branding-guidelines, accessed 2026-12-09), is a real `<button>`, has ≥ 44 × 44 px target and 4.5:1 text contrast, and the logo image has `alt=""` because the text already says it.
- Sign-in, sign-up, reset and "no access" screens are in EN and ES with the right `lang`, and keyboard-only users can complete every flow.
- axe runs on all four screens (sign-in, sign-up, reset, no access) in both languages.

## Accessibility (WCAG 2.2 AA)

| Need | How |
|---|---|
| **Screen-reader-friendly item cards** | Each item is an `<article>` with an `<h3>` name. Sizes in a small table or `<dl>` ("12 oz, $5.75, 210 calories, 128 milligrams caffeine"). "Sold out today" is text in the card. The whole card isn't a single giant link |
| **Allergens not by colour or icon alone** (HIG: "Convey information with more than color alone") | "Contains: milk, wheat, eggs" as text. Any icon has the word next to it. "May contain" is a separate labelled line |
| **Alt text for food photos** (W3C decision tree) | Informative photos: short description of what's shown ("Tall glass of dark cold brew over ice"), in EN **and** ES (schema-required). Purely decorative images: `alt=""`. Don't repeat the item name only |
| **Colour contrast** | Text ≥ 4.5:1, large text and UI ≥ 3:1. Check both light and dark mode and text over photos. Price and allergen text get no "muted" grey below 4.5:1 |
| **Readable text sizes** (HIG: iOS default 17 pt, minimum 11 pt, allow 200% enlargement) | Body ≥ 17 px in `rem`. Nothing under 11 px. Layout reflows at 320 px and 200% zoom. Never disable pinch-zoom |
| **Correct `lang`** (MDN `lang`, WCAG 3.1.1/3.1.2) | `<html lang="en">` or `"es"` follows the language switch. Mixed content, e.g. an untranslated item name, gets its own `lang`. Screen readers then pronounce each correctly |
| **Touch targets** | ≥ 44 × 44 px (HIG default) for chips, size buttons, the language switch |
| **Filters** | Chips are buttons with `aria-pressed`. Sliders have labels and value text ("Up to 200 calories"). Result count is announced politely |
| **Motion** | Respect `prefers-reduced-motion` |
| **Numbers read well** | "128 mg caffeine" in the visual text, `aria-label`/visually hidden text "128 milligrams of caffeine" if needed. Prices as "$5.75" |

**Automated:** axe via `@axe-core/playwright` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` on menu, item detail, filters (open), search results, language = es, offline state, the sign-in screens and the console. Include one test that injects a known violation, so a broken scan can't pass silently. **Manual:** VoiceOver on iPhone and TalkBack on Android for one full browse → filter → item flow in each language. Automated tools miss many issues.

## Sources

- JSON Schema 2020-12: https://json-schema.org/draft/2020-12/json-schema-validation · Ajv: https://ajv.js.org/json-schema.html
- 21 CFR 101.11 (calorie formats, statements): https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11
- WCAG 2.2 3.3.8 Accessible Authentication (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html
- Supabase: testing your database https://supabase.com/docs/guides/database/testing · rate limits and auth flows as cited in doc 04 (accessed 2026-12-09)
- Playwright: emulation https://playwright.dev/docs/emulation · mocking https://playwright.dev/docs/mock · accessibility testing https://playwright.dev/docs/accessibility-testing
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/ · alt-text decision tree: https://www.w3.org/WAI/tutorials/images/decision-tree/
- Apple HIG Accessibility (contrast, text sizes, colour): https://developer.apple.com/design/human-interface-guidelines/accessibility
- MDN `lang`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang · `Intl.NumberFormat`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
