// Example 1: run the real profiles.sql (D9) in PGlite (Postgres in WebAssembly) against a stub of Supabase's
// auth schema and prove the role rules. Run: cd knowledge && node --test supabase-auth-engineer/examples/01-profiles-rls.test.mjs
// The stub mimics what Supabase provides: roles anon/authenticated/service_role, auth.users, auth.uid() reading
// request.jwt.claim.sub, and default privileges that grant every new public table to the API roles
// (docs/profiles-trigger-and-rls.md). Supabase's real auth schema has many more columns; we stub only what the SQL uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const SQL = readFileSync(new URL("./profiles.sql", import.meta.url), "utf8");
const ALICE = "11111111-1111-4111-8111-111111111111"; // will be the owner (super_admin)
const BOB = "22222222-2222-4222-8222-222222222222";   // ordinary registered user

const STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                           (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;`;

async function setup() {
  const db = new PGlite();
  await db.exec(STUB);
  await db.exec(SQL);
  // Sign-ups: Supabase Auth inserts into auth.users; our trigger creates the profile.
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'owner@example.com', '{"full_name":"Shop Owner"}')`, [ALICE]);
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'bob@example.com', '{"role":"super_admin"}')`, [BOB]);
  return db;
}

// Run SQL as a signed-in user, the way PostgREST does: set role + JWT sub for one transaction.
async function asUser(db, sub, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [sub]);
    return tx.query(sql, params);
  });
}
const asAnon = (db, sql) => db.transaction(async (tx) => { await tx.exec("set local role anon"); return tx.query(sql); });

test("a new user gets a profile with role 'user' (metadata can't choose the role)", async () => {
  const db = await setup();
  const { rows } = await db.query("select id, role, display_name from public.profiles order by display_name nulls last");
  assert.deepEqual(rows, [
    { id: ALICE, role: "user", display_name: "Shop Owner" },
    { id: BOB, role: "user", display_name: null }, // {"role":"super_admin"} in user metadata is ignored
  ]);
});

test("a user reads only their own row; anon reads nothing", async () => {
  const db = await setup();
  const { rows } = await asUser(db, BOB, "select id, role from public.profiles");
  assert.deepEqual(rows, [{ id: BOB, role: "user" }]);
  await assert.rejects(asAnon(db, "select role from public.profiles"), /permission denied/);
});

test("a user cannot change their role, insert or delete rows", async () => {
  const db = await setup();
  // No UPDATE grant at all (table-level revoke), so any update is refused before RLS is even consulted.
  await assert.rejects(asUser(db, BOB, "update public.profiles set role = 'super_admin' where id = $1", [BOB]), /permission denied/);
  await assert.rejects(asUser(db, BOB, "update public.profiles set display_name = 'Bob' where id = $1", [BOB]), /permission denied/);
  // No insert/delete grants either.
  await assert.rejects(asUser(db, BOB, "insert into public.profiles (id, role) values (gen_random_uuid(), 'super_admin')"), /permission denied/);
  await assert.rejects(asUser(db, BOB, "delete from public.profiles where id = $1", [BOB]), /permission denied/);
  // Simulate a later mistake: someone re-grants UPDATE on the whole table and adds an "update own row" policy.
  // The guard trigger still blocks the role change, while a harmless own-row change goes through.
  await db.exec(`grant update on table public.profiles to authenticated;
    create policy "oops: update own row" on public.profiles for update to authenticated
      using ((select auth.uid()) = id) with check ((select auth.uid()) = id);`);
  await assert.rejects(asUser(db, BOB, "update public.profiles set role = 'super_admin' where id = $1", [BOB]), /only be changed by the owner/);
  assert.equal((await asUser(db, BOB, "update public.profiles set display_name = 'Bob' where id = $1", [BOB])).affectedRows, 1);
  // ...and other people's rows stay invisible: zero rows updated.
  assert.equal((await asUser(db, BOB, "update public.profiles set display_name = 'x' where id = $1", [ALICE])).affectedRows, 0);
  const { rows } = await db.query("select role from public.profiles where id = $1", [BOB]);
  assert.equal(rows[0].role, "user");
});

test("the owner (postgres, SQL editor) promotes the first super_admin; private.is_super_admin() follows the table", async () => {
  const db = await setup();
  await db.query("update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = 'owner@example.com')");
  const a = await asUser(db, ALICE, "select (select private.is_super_admin()) as ok, (select role from public.profiles) as role");
  assert.deepEqual(a.rows, [{ ok: true, role: "super_admin" }]);
  const b = await asUser(db, BOB, "select (select private.is_super_admin()) as ok");
  assert.equal(b.rows[0].ok, false);
  await assert.rejects(asAnon(db, "select private.is_super_admin()"), /permission denied/);
  // Demotion takes effect on the very next query (no token refresh needed).
  await db.query("update public.profiles set role = 'user' where id = $1", [ALICE]);
  assert.equal((await asUser(db, ALICE, "select (select private.is_super_admin()) as ok")).rows[0].ok, false);
  // Deleting the auth user cascades to the profile.
  await db.query("delete from auth.users where id = $1", [BOB]);
  assert.equal((await db.query("select count(*)::int as n from public.profiles")).rows[0].n, 1);
});

test("profiles.sql can be run twice (re-runnable)", async () => {
  const db = await setup();
  await db.exec(SQL);
  assert.equal((await db.query("select count(*)::int as n from public.profiles")).rows[0].n, 2);
});
