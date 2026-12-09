---
name: supabase-rls-and-roles
description: "Write, review and test the public.profiles table, its sign-up trigger, grants, Row Level Security, the guard trigger that stops anyone but the owner changing a role, and security definer helpers in a private schema (D9). Use for any SQL that touches profiles or roles, any new table that needs RLS, setting the first super_admin, or a role question (user, super_admin, a future staff role)."
---

# Supabase RLS and roles (D9)

Source of truth: `knowledge/supabase-auth-engineer/examples/profiles.sql`, tested in PGlite by `examples/01-profiles-rls.test.mjs`. Facts: `knowledge/supabase-auth-engineer/docs/profiles-trigger-and-rls.md`, `column-security-and-roles.md`. Wording: `docs/04-agent-console-and-security.md` §4.4 "Protecting the role".

## The model

- `public.profiles(id uuid pk → auth.users on delete cascade, role text not null default 'user' check (role in ('user','super_admin')), display_name, created_at)`.
- Roles are read from this table on every request (never JWT claims, never `user_metadata`), so a demotion works on the next request.
- Only the owner changes a role, in Dashboard → SQL Editor (runs as `postgres`). No endpoint, RPC or screen can.

## Four layers (each alone stops self-promotion)

1. **Grants first.** New `public` tables grant everything to `anon`/`authenticated`/`service_role`; policies don't remove grants; a column revoke does nothing while a table grant exists. So `revoke all on table public.profiles from anon, authenticated, service_role; grant select on table public.profiles to authenticated;`.
2. **RLS:** enabled; one policy `for select to authenticated using ((select auth.uid()) = id)`. No insert/update/delete policies in v1. Always `to authenticated`; wrap `auth.uid()` in `(select ...)`.
3. **Guard trigger:** `before insert or update`; unless `current_user = 'postgres'`, a non-`user` insert or any change of `role`/`id` raises `42501`.
4. **Sign-up trigger:** `security definer set search_path = ''`, fully qualified names, always inserts `role = 'user'`. A failing trigger blocks every sign-up: test it.

Helpers that bypass RLS (`security definer`) live only in the non-exposed `private` schema, e.g. `private.is_super_admin()`, used in policies as `(select private.is_super_admin())`.

## Rules

- Every new table in `public`: revoke defaults, grant the minimum, enable RLS, one policy per operation, test as `anon` and `authenticated` (PGlite pattern in example 01).
- Views: `with (security_invoker = true)`.
- If display names become editable: `grant update (display_name)` + an own-row update policy. Never grant `role` or `id`.
- First super_admin: the owner signs up, confirms, then `update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = '<owner email>');`. No email or user id in the repo.
- A future `staff` role needs an owner decision, a check-constraint change and updates to every Function's required role.
