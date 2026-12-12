# Architecture decision records

One decision per file, numbered in order and never renumbered. Owner decisions D1–D11 in [`../README.md`](../README.md) map to ADRs 0001–0011. A changed decision gets a new ADR that links the old one; the old one is marked "superseded", never rewritten.

| ADR | Owner decision | Title | Status |
|---|---|---|---|
| [0001](0001-approve-commits-to-main.md) | D1 | Approve commits straight to `main` | accepted |
| [0002](0002-netlify-free-plan.md) | D2 | Netlify Free plan | accepted |
| [0003](0003-fine-grained-github-token.md) | D3 | Fine-grained GitHub token | accepted |
| [0004](0004-scope-digital-menu-only.md) | D4 | Scope is the digital menu app only | accepted |
| [0005](0005-console-edits-content-only.md) | D5 | The console edits content only | accepted |
| [0006](0006-shared-staff-password-owner-passphrase.md) | D6 | Shared staff password, owner passphrase at Approve | **superseded by 0008, 0009, 0010** |
| [0007](0007-agents-have-names-and-personalities.md) | D7 | Every agent has a name and personality | accepted |
| [0008](0008-supabase-auth-for-the-console.md) | D8 | Supabase Auth for the Agent Console (email + password and Google) | accepted |
| [0009](0009-roles-in-profiles-table.md) | D9 | Roles live in `public.profiles.role`; only `super_admin` uses the console | accepted |
| [0010](0010-publishable-key-only-per-request-checks.md) | D10 | Project URL and publishable key only; every Function checks token and role per request | accepted |
| [0011](0011-step-up-at-approve-mfa.md) | D11 | Step-up at Approve: TOTP MFA (`aal2`) | **proposed** (owner to confirm) |

Template and rules: `.claude/skills/architecture-records/SKILL.md`.
| [0013](0013-live-weather-on-home-and-live-demo-page.md) | D13 | Live Miami weather on Home (NWS) and a sandboxed Live demo page | **proposed** |
| [0014](0014-square-pos-catalog-sync.md) | (new) | Square POS catalog sync: read-only, owner-approved proposals | **proposed** |
| [0015](0015-claude-vision-for-photo-import-and-supplier-labels.md) | (new) | Claude vision for menu-photo import and supplier labels (console agents, optional) | **proposed** |
| [0016](0016-anonymous-opt-in-owner-insights.md) | (new) | Anonymous, opt-in owner insights (counts only, default OFF) | **proposed** |
| [0017](0017-class-demo-live-poll.md) | (new) | Class demo: live poll on Netlify Blobs (anonymous, one vote per device) | **proposed** |
| [0018](0018-recall-alerts-on-device-no-background-push.md) | (new) | Recall alerts: on-device matching, shown when the app opens; true background Web Push (VAPID) is NOT built | **proposed** |
