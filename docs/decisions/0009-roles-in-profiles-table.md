# 0009. Roles live in `public.profiles.role`; only `super_admin` uses the console

Date: 2026-12-09 · Status: **accepted** (owner request, 2026-12-09) · Deciders: owner, software-architect, security-engineer, supabase-auth-engineer

## Context

Anyone can register (0008). Registration must not grant any console power. Only the owner should open the Agents page, chat, see proposals or Approve. The role must be something a signed-in user can **never** change.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. **`public.profiles.role`**, read per request (RLS: own row only, no way for users to write `role`) | A role change works on the next request. No auth hook to maintain. One indexed primary-key lookup | One extra request to Supabase per console call |
| B. Role as a JWT custom claim via a **Custom Access Token Hook** (Supabase's documented RBAC pattern: `user_roles` table + hook + `authorize()` — https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac, accessed 2026-12-09) | No lookup per request; role readable from verified claims | The claim is **stale until the token refreshes** (up to the JWT expiry, 1 hour by default; `auth.jwt()` "is not always up-to-date" — https://supabase.com/docs/guides/database/postgres/row-level-security, accessed 2026-12-09). A demoted admin keeps power for up to an hour. One more moving part (the hook); which plan hooks need is unconfirmed |
| C. Role in `user_metadata` | Easy | **Unsafe:** any signed-in user can change it with `updateUser({ data })` (https://supabase.com/docs/guides/auth/managing-user-data, accessed 2026-12-09) |
| D. Role in `app_metadata` | User-proof | Can only be set with the secret key, which 0010 forbids |

## Decision

**Option A.**

- Table: `public.profiles` — `id uuid primary key references auth.users(id) on delete cascade`, `role text not null default 'user' check (role in ('user','super_admin'))`, `display_name text`, `created_at timestamptz not null default now()`.
- A `security definer` trigger (`set search_path = ''`) on `auth.users` insert creates the row, **always with role `user`** (it never reads metadata for the role).
- Privileges first: on existing projects a new public table grants everything to `anon`, `authenticated` and `service_role` (https://supabase.com/docs/guides/database/postgres/row-level-security, accessed 2026-12-09). So `revoke all on public.profiles from anon, authenticated;` then `grant select on public.profiles to authenticated;`. A column-level revoke does nothing while a table-level grant exists (https://www.postgresql.org/docs/current/sql-revoke.html, accessed 2026-12-09), so we never rely on one. Column grants only for `display_name`, and only if it ever becomes editable.
- RLS on, with one policy: authenticated users may `SELECT` only their own row (`(select auth.uid()) = id`). No INSERT, UPDATE or DELETE policies.
- A `BEFORE UPDATE` guard trigger refuses any change to `role` that doesn't come from the owner's SQL editor (defence in depth).
- If a future RLS policy needs the caller's role, it calls a `security definer` helper in a **non-exposed `private` schema** (e.g. `private.current_role()`), wrapped in `(select …)`. Never put such a helper in an exposed schema (same URL).
- **Only the owner changes a role**, in the Supabase dashboard SQL editor (runs as `postgres`). The first `super_admin` is set that way after the owner signs up. No bootstrap endpoint.
- **Only `super_admin` uses the Agent Console:** Agents page, chat, jobs, proposals, uploads, nutrition estimate, sold-out toggles (`POST /api/availability`) and Approve. A `user` sees a "no access" screen.
- Customers never sign in: the menu and `GET /api/availability` stay public.
- Tested SQL: `knowledge/supabase-auth-engineer/examples/profiles.sql` (written by agent-builder).

## Consequences

- Good: demoting or removing an admin takes effect on the next request; registration is harmless.
- Bad: sold-out toggles now need the owner (no `staff` role yet). Open question: add a `staff` role later for toggles only.
- A failing sign-up trigger blocks every sign-up, so it is tested (build-plan phase 1).
- Bad: one Supabase request per console call (cheap; PK lookup).

## Links

docs/README.md (D9) · docs/03-architecture.md (Data model: profiles) · docs/build-plan.md phase 1
