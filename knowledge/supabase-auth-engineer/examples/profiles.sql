-- profiles.sql: roles for Miami Coffee Shop Menu (D9). Run once in Supabase Dashboard > SQL Editor (runs as postgres).
-- Tested in PGlite by 01-profiles-rls.test.mjs (stub auth schema). Sources: knowledge/supabase-auth-engineer/docs/
-- profiles-trigger-and-rls.md and column-security-and-roles.md (Supabase docs, accessed 2026-12-09).
-- Re-runnable: drops and recreates its own objects only (never touches auth.users rows).

-- 1. The table. One row per auth user; the role defaults to 'user'.
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         text not null default 'user' check (role in ('user', 'super_admin')),
  display_name text check (char_length(display_name) <= 80),
  created_at   timestamptz not null default now()
);

-- 2. RLS on. New public tables grant ALL to anon/authenticated/service_role by default and policies
--    don't take grants back. A column-level revoke alone does nothing while a table-level grant exists, so revoke
--    at table level, then grant only SELECT. (service_role is revoked too: D10 never uses a secret key.)
alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated, service_role;
grant select on table public.profiles to authenticated;
-- Later, only if users may edit their name (never "role", never "id"):
--   grant update (display_name) on table public.profiles to authenticated;  + an "update own row" policy.

drop policy if exists "profiles: read own row" on public.profiles;
create policy "profiles: read own row" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles: update own display name" on public.profiles;
-- No INSERT, UPDATE or DELETE policy in v1: rows are created by the trigger and removed by the cascade.

-- 3. New user -> profile row, always role 'user'. security definer + empty search_path (schema-qualify everything).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role, display_name)
  values (new.id, 'user',
          left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 4. Guard trigger (defence in depth, our design): only the postgres role (Dashboard > SQL Editor) may give a
--    profile any role but 'user' or change a role/id. The API roles (anon, authenticated, service_role) never can.
--    current_user, not session_user: in a PostgREST request session_user is the login role and current_user the
--    API role; the sign-up trigger runs as postgres (security definer) and only ever inserts 'user'.
create or replace function public.guard_profile_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user <> 'postgres' then
    if tg_op = 'INSERT' and new.role <> 'user' then
      raise exception 'profiles.role can only be set by the owner in the SQL editor' using errcode = '42501';
    elsif tg_op = 'UPDATE' and (new.role is distinct from old.role or new.id is distinct from old.id) then
      raise exception 'profiles.role can only be changed by the owner in the SQL editor' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before insert or update on public.profiles
  for each row execute function public.guard_profile_role();

-- 5. Helper for RLS policies on future tables (e.g. an approvals table): security definer, NOT in an exposed schema.
--    Use it as:  using ((select private.is_super_admin()))
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin'
  );
$$;
revoke execute on function private.is_super_admin() from public, anon;
grant execute on function private.is_super_admin() to authenticated;

-- 6. First super_admin (owner only, once, after signing up normally). Run by hand, not part of this script:
--    update public.profiles set role = 'super_admin'
--    where id = (select id from auth.users where email = '<owner email>');
