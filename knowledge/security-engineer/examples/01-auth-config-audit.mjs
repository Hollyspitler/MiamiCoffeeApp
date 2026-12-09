// Example 1: a reviewer's static audit of the Supabase auth pieces (D9, D10). Reads the real profiles.sql and the
// Function gate from knowledge/supabase-auth-engineer/examples/ and checks the controls in
// docs/supabase-auth-security.md. Then shows it catches a broken SQL file.
// Run from the repo root: node knowledge/security-engineer/examples/01-auth-config-audit.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dir = new URL("../../supabase-auth-engineer/examples/", import.meta.url);
const SQL = readFileSync(new URL("profiles.sql", dir), "utf8");
const GATE = readFileSync(new URL("lib/require-super-admin.mjs", dir), "utf8");

const code = (sql) => sql.replace(/--.*$/gm, "").replace(/\s+/g, " ").toLowerCase();

export function auditSql(raw) {
  const s = code(raw), f = [];
  if (!/revoke all on table public\.profiles from anon, authenticated/.test(s)) f.push("[High] no table-level revoke from anon, authenticated");
  if (/grant (all|insert|update|delete)[^;]* on table public\.profiles to (anon|authenticated)/.test(s)) f.push("[High] write grant to an API role");
  if (/grant update \([^)]*\brole\b/.test(s)) f.push("[High] column grant on role");
  if (!/alter table public\.profiles enable row level security/.test(s)) f.push("[High] RLS not enabled");
  for (const p of s.match(/create policy [^;]+;/g) ?? []) {
    if (!/ to (authenticated|anon)/.test(p)) f.push(`[High] policy without a role: ${p.slice(14, 60)}`);
    if (/ for (insert|update|delete|all) /.test(p)) f.push(`[High] write policy in v1: ${p.slice(14, 60)}`);
  }
  for (const fn of s.match(/create or replace function [^$]+\$\$/g) ?? []) {
    if (/security definer/.test(fn) && !/set search_path = ''/.test(fn)) f.push(`[High] security definer without search_path '': ${fn.slice(27, 70)}`);
    if (/security definer/.test(fn) && !/returns trigger/.test(fn) && !/function private\./.test(fn)) f.push(`[High] security definer helper outside private: ${fn.slice(27, 70)}`);
  }
  if (!/values \(new\.id, 'user'/.test(s)) f.push("[High] sign-up trigger doesn't force role 'user'");
  if (!/before insert or update on public\.profiles/.test(s)) f.push("[Medium] no guard trigger");
  return f;
}

export function auditGate(src) {
  const f = [];
  for (const bad of [/sb_secret_/i, /service_?role/i, /SECRET_KEY/, /JWT_SECRET/, /auth\.admin/, /getSession\(/])
    if (bad.test(src)) f.push(`[High] gate references ${bad}`);
  for (const need of ["claims.iss !== issuer", 'claims.aud !== "authenticated"', 'claims.role !== "authenticated"', "is_anonymous", '"auth_unavailable"', '"cross_origin"', '"mfa_required"', "apikey: publishableKey"])
    if (!src.includes(need)) f.push(`[High] gate is missing ${need}`);
  if (/user_metadata/.test(src.replace(/\/\/.*$/gm, ""))) f.push("[High] gate reads user_metadata");
  return f;
}

// 1) The real files pass.
assert.deepEqual(auditSql(SQL), []);
assert.deepEqual(auditGate(GATE), []);

// 2) The classic mistakes are caught.
const broken = `create table public.profiles (id uuid primary key, role text default 'user');
alter table public.profiles enable row level security;
grant update on table public.profiles to authenticated;
create policy "own" on public.profiles for update using (auth.uid() = id);
create or replace function public.is_admin() returns boolean language sql security definer as $$ select true $$;`;
const found = auditSql(broken);
console.log(found.map((x) => " - " + x).join("\n"));
assert.ok(found.some((x) => x.includes("table-level revoke")));
assert.ok(found.some((x) => x.includes("write grant")));
assert.ok(found.some((x) => x.includes("policy without a role")));
assert.ok(found.some((x) => x.includes("search_path")));
assert.ok(found.some((x) => x.includes("outside private")));
assert.ok(auditGate('const k = process.env.SUPABASE_SECRET_KEY;').length > 0);
console.log("OK: profiles.sql and the Function gate pass the auth audit; missing revokes, open policies, unsafe security definer helpers and secret keys are caught");
