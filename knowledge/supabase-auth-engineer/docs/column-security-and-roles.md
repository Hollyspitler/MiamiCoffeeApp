# Column privileges and RBAC options (why D9 reads a table)

Sources (accessed 2026-12-09):
- Column Level Security: https://supabase.com/docs/guides/database/postgres/column-level-security
- Custom Claims & RBAC: https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac (redirects to /docs/guides/api/custom-claims-and-role-based-access-control-rbac)
- Custom access token hook: https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
- RLS (`auth.jwt()` staleness): https://supabase.com/docs/guides/database/postgres/row-level-security
- Sessions (`refreshSession()` to pick up changed claims): https://supabase.com/docs/guides/auth/sessions

## Column privileges

- RLS controls rows, not columns. Column privileges: `revoke update on table t from authenticated; grant update (title, content) on table t to authenticated;`.
- "If you have both, and you revoke the column-level privilege, the table-level privilege will still be in effect." Revoke at table level first.
- Supabase calls it "an advanced feature" and recommends "RLS policies in combination with a dedicated table for handling user roles". "Restricted roles cannot use the wildcard operator (`*`)" on the table; tested: with table-level `SELECT` granted, `select *` still works for us.
- Our v1 grants no UPDATE at all. If display names become editable: `grant update (display_name)` + an own-row update policy; never grant `role` or `id`.

## RBAC: claim in the JWT vs table per request

| | Custom Access Token Hook (Supabase's RBAC guide) | `profiles.role` read per request (D9/D10) |
|---|---|---|
| How | `user_roles` table + a Postgres hook granted to `supabase_auth_admin` writes a `user_role` claim; an `authorize()` security definer function reads `auth.jwt()` in policies | Functions read `profiles` with the user's token; RLS uses `(select private.is_super_admin())` |
| Pro | No lookup per request | Demotion takes effect on the next request; no hook to maintain |
| Con | Role stale until the token refreshes (up to 1 h); `auth.jwt()` "is not always up-to-date"; the hook only changes the access token, clients must decode it | One indexed PK lookup per request |

Hook limits: required claims can't be removed; its `role` claim may only be `anon` or `authenticated`. Plan requirements **to verify**. Decision: table per request.
