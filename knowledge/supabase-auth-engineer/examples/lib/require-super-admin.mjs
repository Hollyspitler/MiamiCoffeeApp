// The auth gate every console Netlify Function runs first (D10; contract in docs/03-architecture.md).
// Uses only the project URL and the publishable key. Facts: knowledge/supabase-auth-engineer/docs/token-verification.md.
//
//   const auth = makeAuth({ supabaseUrl: process.env.SUPABASE_URL,
//                           publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY, siteOrigin: process.env.URL });
//   export default async (req) => {                       // e.g. agents-approve
//     const a = await auth.requireSuperAdmin(req, { aal2: true }); if (!a.ok) return a.response; ...
//   };
//   GET /api/me: const a = await auth.requireUser(req); return Response.json({ userId, email, role, aal }) ...
import { createClient } from "@supabase/supabase-js";

const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const ERRORS = {
  auth_required: [401, "Please sign in again."],
  not_super_admin: [403, "This account doesn't have access to the Agent Console."],
  cross_origin: [403, "cross-origin request refused"],
  mfa_required: [403, "Enter the code from your authenticator app to approve."],
  auth_unavailable: [503, "Sign-in is unavailable right now. Try again in a minute."],
};
export function fail(code) {
  const [status, error] = ERRORS[code];
  const headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (status === 401) headers["www-authenticate"] = "Bearer";
  return { ok: false, code, response: new Response(JSON.stringify({ error, code }), { status, headers }) };
}

export function makeAuth({ supabaseUrl, publishableKey, siteOrigin, fetch = globalThis.fetch }) {
  if (!supabaseUrl || !publishableKey) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required");
  const base = supabaseUrl.replace(/\/$/, "");
  const issuer = `${base}/auth/v1`, rest = `${base}/rest/v1`;
  // getClaims() keeps the JWKS in a process-wide cache (10 min), so one client per instance is enough;
  // a fresh client per request behaves the same.
  const verifier = createClient(supabaseUrl, publishableKey, { global: { fetch }, auth: NO_SESSION });

  // Steps 1–5: Origin, Bearer, verify, claims, role. Returns the role instead of refusing (used by GET /api/me).
  async function requireUser(req) {
    if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("origin") !== siteOrigin) return fail("cross_origin");
    const m = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(req.headers.get("authorization") ?? "");
    if (!m) return fail("auth_required");
    const token = m[1];
    // Signature + exp against the project's JWKS (ES256). Legacy HS256 or unknown kid → Auth's GET /auth/v1/user.
    let claims;
    try {
      const { data, error } = await verifier.auth.getClaims(token);
      if (error) return fail(error.name === "AuthRetryableFetchError" || error.status >= 500 ? "auth_unavailable" : "auth_required");
      claims = data?.claims;
    } catch { return fail("auth_unavailable"); }
    // getClaims checks signature and exp only; check issuer, audience, Postgres role and anonymous users ourselves.
    if (!claims?.sub || claims.iss !== issuer || claims.aud !== "authenticated" || claims.role !== "authenticated" || claims.is_anonymous === true)
      return fail("auth_required");
    // Role from public.profiles, read AS the user (publishable key in apikey, user's token as Bearer), so RLS
    // returns only their own row. Never from JWT claims or user_metadata. Any failure → 503, never open.
    let row;
    try {
      const res = await fetch(`${rest}/profiles?id=eq.${encodeURIComponent(claims.sub)}&select=role`,
        { headers: { apikey: publishableKey, authorization: `Bearer ${token}`, accept: "application/json" } });
      if (!res.ok) return fail("auth_unavailable");
      [row] = await res.json();
    } catch { return fail("auth_unavailable"); }
    return { ok: true, user: { userId: claims.sub, email: claims.email, role: row?.role ?? null, aal: claims.aal ?? "aal1" } };
  }

  async function requireSuperAdmin(req, { aal2 = false } = {}) {
    const a = await requireUser(req);
    if (!a.ok) return a;
    if (a.user.role !== "super_admin") return fail("not_super_admin");
    if (aal2 && a.user.aal !== "aal2") return fail("mfa_required"); // D11 (proposed): Approve only
    return a;
  }
  return { requireUser, requireSuperAdmin };
}
