# Miami Coffee Shop Menu: research docs

Research for **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co., deployed on Netlify. Customers browse drinks, food and seasonal specials. Each item shows its photo, price and calories per size, caffeine, sugar, allergens, dietary tags, milk and add-on options with their cost and calories, and whether it's sold out today. They can search, filter by category or diet, and switch between English and Spanish.

The menu lives in the repo as **`data/menu.json`**, validated by a JSON Schema, as the single source of truth. Missing nutrition is estimated from **USDA FoodData Central** and marked "estimated" until staff confirm. The owner uses an **Agent Console** (signed in with **Supabase Auth**: email + password or Continue with Google; only the `super_admin` role gets in) to chat with the expert agents, and an agent's proposed menu change is committed only when a `super_admin` approves it. Customers never sign in.

These docs are context for the expert agents. Each file stands on its own and ends with its sources.

| # | File | What it covers |
|---|---|---|
| 1 | [01-use-case-and-menu-data-model.md](01-use-case-and-menu-data-model.md) | Fields a coffee menu needs, the JSON Schema, USDA estimates, FDA calorie and allergen rules for a single shop, prices and Miami-Dade sales tax, search and filters |
| 2 | [02-installability-and-offline.md](02-installability-and-offline.md) | Installing on iPhone and Android, caching the menu and photos for weak Wi-Fi, updating the cache, when Capacitor would be needed |
| 3 | [03-architecture.md](03-architecture.md) | Static site + Netlify Functions, Supabase Auth for the console (sign-in flows, per-request token + role check, `profiles`), menu change → build → redeploy, image optimization, "sold out today" with Netlify Blobs, limits, env vars, CSP |
| 4 | [04-agent-console-and-security.md](04-agent-console-and-security.md) | Agent list with personalities, chat, schema-checked proposals and diff, `super_admin` Approve → commit → redeploy, long jobs, who can do what (D8–D11), token, allowlist, rate limits |
| 5 | [05-testing-and-accessibility.md](05-testing-and-accessibility.md) | Schema, display, search/filter, offline and console tests, and WCAG 2.2 AA for item cards, allergens, photos, contrast, text size and `lang` |
| — | [decisions/](decisions/) | Architecture decision records 0001–0011, one per owner decision D1–D11 |
| — | [build-plan.md](build-plan.md) | Phased plan to build Supabase Auth later (setup, SQL, Functions, console UI, step-up, CSP/SW, tests, rollout) |
| – | [setup.md](setup.md) | Owner's go-live steps: Netlify environment variables, password hashes, GitHub token scope, spend limit, checks and rollback. Describes the app as deployed today (shared staff password, D6); `build-plan.md` phase 7 replaces it for Supabase Auth |
| — | [samples/](samples/) | `menu.schema.json`, a valid `menu.sample.json`, the validator, 19 passing tests, the USDA estimate demo |
| — | [expert-roster.md](expert-roster.md) | The agent team (now including `supabase-auth-engineer`): names and personalities, skills, who uses which, who does what |

## Owner decisions

| # | Decision | Date |
|---|---|---|
| D1 | **Approve commits straight to `main`.** One click = one commit = a production deploy | 2026-12-09 |
| D2 | **Netlify Free plan** for now. No env-var scopes. 2 code-based rate-limit rules | 2026-12-09 |
| D3 | **Fine-grained personal access token**: this repo only, Contents read/write, no Workflows, 90-day expiry | 2026-12-09 |
| D4 | **Scope is the digital menu app only** | 2026-12-09 |
| D5 | **The console edits content only:** `data/menu.json` (via validated operations) and `public/images/menu/`. Code changes go through Claude Code with review | 2026-12-09 |
| D6 | ~~Staff chat with a shared staff password. Only the owner approves (owner passphrase at Approve)~~ **Superseded by D8–D10** | 2026-12-09 |
| D7 | **Every agent has a name and personality**, shown in the console | 2026-12-09 |
| D8 | **Supabase Auth replaces D6.** Email + password (sign up with email confirmation, log in, log out, forgot password → reset link → set new password) and **Continue with Google** (`signInWithOAuth({ provider: 'google' })`, PKCE). The shared staff password, owner passphrase, `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH` and the `__Host-mcc_session` cookie are retired | 2026-12-09 |
| D9 | **Roles live in `public.profiles.role`** (`user` by default, or `super_admin`), created by a trigger on sign-up, RLS so people read only their own row and can never change their role. Only the owner sets roles, in the Supabase SQL editor. **Only `super_admin` uses the Agent Console** (Agents page, chat, proposals, Approve, uploads, nutrition, jobs, sold-out toggles). Anyone may register; a `user` gets no console access. Customers never sign in | 2026-12-09 |
| D10 | **Only the Supabase project URL and publishable key; no secret key anywhere.** Every console Function checks the access token (`getClaims`, asymmetric signing keys) and reads the role from `profiles` with the user's own token **on every request**. `SESSION_SECRET` becomes `PROPOSAL_SIGNING_SECRET` | 2026-12-09 |
| D11 | *Proposed, owner to confirm:* **step-up at Approve = TOTP MFA**; Approve requires `aal2` on the access token (replaces the re-entered passphrase; works for Google users too) | proposed 2026-12-09 |
| D12 | *Proposed 2026-12-10, owner to confirm by merging after the demo:* **widen D4** to the café's website (Home, Menu, Visit, Our story, Catering, Cafecito Club, EN/ES/HT), Allergy Safe Mode (stored only on the device), an on-device concierge, the "Powered by MenuGuard AI" business page, and six growth agents. Weather only for `specials-planner`, as owner-approved proposals. Still no new server, customers never sign in. See [ADR 0012](decisions/0012-brand-site-menuguard-and-growth-agents.md) and [placeholders.md](placeholders.md) | proposed 2026-12-10 |
| D13 | *Proposed 2026-12-10, owner to confirm by merging:* **live Miami weather on the Home page** (free US National Weather Service API through a cached Netlify Function, owner's `weatherPicks` from existing items, widget hides on any failure) and a **sandboxed Live demo page** (`#demo`: scripted agents, real validator, nothing leaves the browser). Reverses D4's removal of customer weather and ADR 0012's "never in the customer site". See [ADR 0013](decisions/0013-live-weather-on-home-and-live-demo-page.md) | proposed 2026-12-10 |

Full records (context, options, consequences): [decisions/](decisions/): D1–D11 are ADRs 0001–0011 (D8–D11 are [0008](decisions/0008-supabase-auth-for-the-console.md), [0009](decisions/0009-roles-in-profiles-table.md), [0010](decisions/0010-publishable-key-only-per-request-checks.md), [0011](decisions/0011-step-up-at-approve-mfa.md)). Nothing is built yet: [build-plan.md](build-plan.md).

## Still open

1. **Netlify Free plan features to confirm:** whether **Blobs** and **Image CDN** are included or metered on Free. The docs pages don't say. Fallbacks are in doc 03.
2. **Sales tax at the shop's address:** 7% in most of Miami-Dade. Some resort-tax cities add a local food-and-beverage tax. Confirm with an accountant (doc 01).
3. **Allergen notice wording:** match it to what the kitchen really handles (doc 01).
4. **Real menu, prices and nutrition:** the sample is illustrative. Caffeine for espresso and cold brew should come from the roaster.
5. **The repo is public:** agent prompts and the menu are readable by anyone. Consider making it private before agent commits go live.
6. **Claude model defaults and a monthly spend limit** in the Claude Console.

**Auth (D8–D11), owner to decide:**

7. **D11 step-up:** confirm TOTP MFA (`aal2`) for Approve, or choose the weaker "recent sign-in" check. See [ADR 0011](decisions/0011-step-up-at-approve-mfa.md).
8. **A future `staff` role** that can only toggle "sold out today". Until then only `super_admin` can (D9).
9. **Open registration:** keep sign-up open to anyone (a `user` sees "no access"), or turn off new sign-ups after the owner's account exists. Open sign-up invites bot sign-ups that burn email quota; CAPTCHA (hCaptcha or Turnstile) is the documented mitigation (https://supabase.com/docs/guides/auth/auth-smtp, https://supabase.com/docs/guides/auth/auth-captcha, accessed 2026-12-09).
10. **Custom SMTP provider** for confirmation and reset emails (launch blocker): the built-in sender allows **2 emails per hour**, only to the org's team addresses, no SLA (https://supabase.com/docs/guides/auth/auth-smtp, accessed 2026-12-09). Options listed there include Resend, AWS SES, Postmark, SendGrid, ZeptoMail and Brevo. Needs a sending domain with DKIM, SPF and DMARC.
11. **Supabase plan:** Free has 50,000 monthly active users and 2 active projects, and **pauses projects after 1 week of inactivity** (https://supabase.com/pricing, accessed 2026-12-09). Pausing is triggered by low database activity over 7 days, with a warning email about a week before; paid projects are never paused (https://supabase.com/docs/guides/platform/free-project-pausing, accessed 2026-12-09). A paused project means nobody can sign in to the console (the customer menu keeps working). Free + regular use, or Pro?
12. **Asymmetric JWT signing keys (ES256):** must be enabled in the project before launch, otherwise `getClaims()` calls the Auth server on every request and the JWKS is empty (https://supabase.com/docs/guides/auth/signing-keys, https://supabase.com/docs/reference/javascript/auth-getclaims, accessed 2026-12-09). Owner action in the dashboard (build-plan phase 0).
13. **Google consent screen:** brand verification (name and logo) "may take a few business days"; without a Supabase custom domain users see `<project>.supabase.co` on the consent screen (https://supabase.com/docs/guides/auth/social-sign-in/auth-google, accessed 2026-12-09). Verify the brand? Pay for a custom domain (price not checked)?
14. **Unconfirmed plan details:** which Supabase plan Auth hooks need (only relevant if we ever move roles into JWT claims), and whether TOTP MFA is free on every plan (needed for D11). Check before phase 4.

## The team

`docs/expert-roster.md` is the source of truth: an orchestrator (Naomi), a meta agent (Theo) and the experts, including **Rafa** (`menu-data-nutrition`: `menu.json`, JSON Schema, USDA FoodData Central, FDA calorie formats) and **Hollyspitler** (`food-labeling-compliance`: nine allergens, cross-contact wording, FDA menu labeling for a single shop, the Miami-Dade tax line), and the new **`supabase-auth-engineer`** (Supabase Auth setup, the `profiles` table and RLS, the `requireSuperAdmin` check in Functions, the console sign-in screens; D8–D11). Each agent has a knowledge folder in `knowledge/<agent-id>/`. `python3 scripts/validate_team.py` checks that everything agrees.

## Key facts

- Menu prices are shown **before tax**. Calories follow FDA formats (rounding, "150/210 Cal", "60-120 Cal", the 2,000-calorie statement) voluntarily, since a single shop isn't covered by the chain rule.
- The **nine** major allergens include **sesame** (since 2023-01-01).
- Netlify sync and streaming Functions stop at **60 s**. Background Functions run up to **15 min** (Free plan included).
- USDA FDC: **1,000 requests/hour/IP** with a key, CC0 data, credit FDC.
- Supabase **publishable key** (`sb_publishable_…`) is "safe to expose online"; the **secret key** bypasses Row Level Security and is never used here (https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09).
