# 0006. Shared staff password; only the owner approves (owner passphrase)

Date: 2026-12-09 · Status: **superseded by [0008](0008-supabase-auth-for-the-console.md), [0009](0009-roles-in-profiles-table.md) and [0010](0010-publishable-key-only-per-request-checks.md)** (same day, at the owner's request) · Deciders: owner, security-engineer

## Context

Staff need to chat with agents; only the owner may publish changes. No database, Netlify Free plan.

## Options considered

A. One shared staff password + an owner passphrase, scrypt hashes in env vars, a signed `__Host-mcc_session` cookie. B. Netlify Identity. C. A hosted identity provider. A was chosen as the smallest thing with no new service.

## Decision (historical)

Staff sign in with a shared password (`STAFF_PASSWORD_HASH`) and get a `staff` session; the owner signs in with a passphrase (`OWNER_PASSPHRASE_HASH`) and gets an `owner` session; the passphrase is re-entered at Approve. Sessions are HMAC-signed with `SESSION_SECRET`.

## Consequences (why it was superseded)

- A shared password can't be revoked for one person and leaves no per-person audit trail.
- The owner asked for real accounts (email + password and Google) with roles. See 0008–0010.
- A built version of this design exists on the dev branch `claude/adoring-turing-s2e9fq`; `docs/build-plan.md` replaces it.

## Links

docs/README.md (D6, D8–D10) · docs/build-plan.md
