# Knowledge: Security engineer (`security-engineer`)

`security-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [github-fine-grained-token.md](docs/github-fine-grained-token.md): GitHub fine-grained personal access token (decision D3)
  - Source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
  - Source: https://docs.github.com/en/rest/repos/contents
  - Source: https://docs.github.com/en/rest/git/trees
  - Source: https://docs.github.com/en/rest/git/commits
  - Source: https://docs.github.com/en/rest/git/refs
- [owasp-llm-top-10.md](docs/owasp-llm-top-10.md): OWASP Top 10 for LLM Applications, applied to the Agent Console
  - Source: https://genai.owasp.org/llm-top-10/
  - Source: https://genai.owasp.org/llmrisk/llm01-prompt-injection/
- [supabase-auth-security.md](docs/supabase-auth-security.md): security review checklist for Supabase Auth (D8–D11): keys, grants, RLS, triggers, the Function gate, fail closed, CSP, step-up, proposal HMAC. Replaces the retired staff password / owner passphrase / session cookie note
  - Source: https://supabase.com/docs/guides/getting-started/api-keys
  - Source: https://supabase.com/docs/guides/database/postgres/row-level-security
  - Source: https://supabase.com/docs/reference/javascript/auth-getclaims
  - Source: https://supabase.com/docs/guides/auth/auth-mfa
  - Source: https://www.postgresql.org/docs/current/sql-revoke.html

## Worked examples (`examples/`)

- [01-auth-config-audit.mjs](examples/01-auth-config-audit.mjs): static audit of `knowledge/supabase-auth-engineer/examples/profiles.sql` and the Function gate (table-level revoke, RLS, role-scoped policies, `security definer` hygiene, sign-up trigger forces `user`, no secret key, iss/aud/role/anonymous checks, fail closed), plus a broken file it catches. Run from the repo root: `node knowledge/security-engineer/examples/01-auth-config-audit.mjs`. **Ran and passed 2026-12-09**
- [02-csp-check.mjs](examples/02-csp-check.mjs): check the console CSP for the Supabase design (`script-src 'self'`, `connect-src 'self'` + the project origin only, no inline, `frame-ancestors 'none'`). Run from the repo root: `node knowledge/security-engineer/examples/02-csp-check.mjs`. **Ran and passed 2026-12-09**
- [03-proposal-scan.mjs](examples/03-proposal-scan.mjs): deterministic output check on proposal content on every string a `propose_menu_change` would write (OWASP LLM01, LLM05). Run from the repo root: `node knowledge/security-engineer/examples/03-proposal-scan.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
