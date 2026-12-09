# profiles table, sign-up trigger and Row Level Security (D9)

Sources (accessed 2026-12-09):
- User management (profiles + trigger): https://supabase.com/docs/guides/auth/managing-user-data
- Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Securing your API (grants): https://supabase.com/docs/guides/api/securing-your-api
- PostgreSQL REVOKE: https://www.postgresql.org/docs/current/sql-revoke.html

## Facts

- The `auth` schema is not exposed in the API; make your own `public.profiles`, referencing `auth.users` **by primary key** with `on delete cascade` ("Columns ... managed by Supabase may change at any time").
- Trigger pattern: `create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = ''` + `create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();`.
- With `search_path = ''` every name must be schema-qualified, otherwise every sign-up fails with `Database error saving new user`. "If the trigger fails, it could block signups, so test your code thoroughly."
- "Don't insert the profile from the client after sign-up": no insert policy, the client insert fails RLS. The trigger can insert because the function is `security definer` owned by `postgres`.
- **Never authorize on `user_metadata` / `raw_user_meta_data`**: "Any signed-in user can add, overwrite, or remove fields". `app_metadata` is user-proof but needs the secret key to set (not available to us, D10).
- Grants come first, then RLS. On existing projects a new `public` table grants every privilege to `anon`, `authenticated` and `service_role`, and "adding policies doesn't remove them". Postgres: revoking a column privilege has no effect while the table-level privilege exists.
- Policies: one per operation, always `to authenticated` (no `to` = also `anon`). `USING` filters existing rows; `WITH CHECK` validates new rows. Wrap `auth.uid()` as `(select auth.uid())` (cached per statement as an initPlan). Index columns used by policies (`id` is the PK).
- `security definer` helpers: `set search_path = ''` and **never in an exposed schema** (they'd be callable via the Data API with owner rights). Use a `private` schema.
- Views bypass RLS by default; on Postgres 15+ create them `with (security_invoker = true)`.
- Deleting a user cascades but doesn't void issued tokens before `exp`. A ban "does not revoke existing sessions".

## Our SQL

`examples/profiles.sql` (tested by `examples/01-profiles-rls.test.mjs` in PGlite):
1. `public.profiles (id uuid pk → auth.users on delete cascade, role text not null default 'user' check (role in ('user','super_admin')), display_name, created_at)`.
2. RLS on; `revoke all ... from anon, authenticated, service_role`; `grant select ... to authenticated`; policy "read own row" `for select to authenticated using ((select auth.uid()) = id)`. No insert/update/delete policies or grants in v1.
3. `handle_new_user()` always inserts role `'user'` (metadata can't choose it; display name from `full_name`/`name` is cosmetic).
4. `guard_profile_role()` before insert/update: unless `current_user` is `postgres` (the SQL editor), a non-`user` insert or any role/id change raises `42501`. (Our design, not a Supabase snippet. We test `current_user` because PGlite can't model PostgREST's login role; in Supabase, API requests run as `authenticator` → `set role authenticated`, so `current_user` is the API role.)
5. `private.is_super_admin()` security definer helper for RLS on future tables, used as `(select private.is_super_admin())`.
6. First super_admin, by the owner in Dashboard > SQL Editor after signing up: `update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = '<owner email>');`. Keep the email out of the repo.

Run in Supabase: Dashboard > SQL Editor > paste `profiles.sql` > Run. Then the Security Advisor should show no findings for `profiles`. The test proves: new user → `user`; a user sees only their row, anon nothing; update/insert/delete refused; role change refused even after an accidental re-grant; owner promotion and demotion apply on the next query; delete cascades.
