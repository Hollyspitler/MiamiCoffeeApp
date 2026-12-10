// The auth gate every console Function runs first (D8–D10). Uses only SUPABASE_URL and
// SUPABASE_PUBLISHABLE_KEY, never a secret key. Based on the tested example in
// knowledge/supabase-auth-engineer/examples/lib/require-super-admin.mjs.
//
// Order: same Origin (non-GET) → Bearer token → signature + expiry with getClaims() (JWKS, ES256; a legacy
// HS256 project falls back to Auth's /user endpoint) → iss/aud/role/is_anonymous → role read from
// public.profiles AS the user, so row level security returns only their own row. Any network failure
// fails closed (503). Logs carry the user id and the verdict only, never the token.
import { createClient } from "@supabase/supabase-js";
import { HttpError, requireEnv, sameOrigin } from "./http.mjs";

const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
export const AUTH_ERRORS = {
  auth_required: [401, "Please sign in again."],
  not_super_admin: [403, "This account doesn't have access to the Agent Console."],
  cross_origin: [403, "cross-origin request refused"],
  mfa_required: [403, "Enter the code from your authenticator app to approve."],
  auth_unavailable: [503, "Sign-in is unavailable right now. Try again in a minute."],
};
export const authError = (code) => new HttpError(AUTH_ERRORS[code][0], AUTH_ERRORS[code][1], code);

let fetchImpl = (...a) => globalThis.fetch(...a);
export const setAuthFetch = (f) => { fetchImpl = f; verifier = null; };

let verifier = null, verifierKey = "";
function client(url, key) {
  // getClaims() caches the JWKS per project in memory (10 min), so one client per warm instance is enough.
  if (!verifier || verifierKey !== `${url} ${key}`) {
    verifier = createClient(url, key, { global: { fetch: (...a) => fetchImpl(...a) }, auth: NO_SESSION });
    verifierKey = `${url} ${key}`;
  }
  return verifier;
}

export async function requireUser(req) {
  if (!sameOrigin(req)) throw authError("cross_origin");
  const m = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(req.headers.get("authorization") ?? "");
  if (!m) throw authError("auth_required");
  const token = m[1];
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = requireEnv("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY");
  const base = SUPABASE_URL.replace(/\/$/, "");

  let claims;
  try {
    const { data, error } = await client(base, SUPABASE_PUBLISHABLE_KEY).auth.getClaims(token);
    if (error) throw authError(error.name === "AuthRetryableFetchError" || error.status >= 500 ? "auth_unavailable" : "auth_required");
    claims = data?.claims;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw authError("auth_unavailable");
  }
  // getClaims() checks the signature and expiry; the rest is ours.
  if (!claims?.sub || claims.iss !== `${base}/auth/v1` || claims.aud !== "authenticated" || claims.role !== "authenticated" || claims.is_anonymous === true)
    throw authError("auth_required");

  let row;
  try {
    const res = await fetchImpl(`${base}/rest/v1/profiles?id=eq.${encodeURIComponent(claims.sub)}&select=role`,
      { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, authorization: `Bearer ${token}`, accept: "application/json" } });
    if (!res.ok) throw new Error(`profiles ${res.status}`);
    [row] = await res.json();
  } catch {
    console.log(`[auth] user=${claims.sub} verdict=auth_unavailable`);
    throw authError("auth_unavailable");
  }
  return { userId: claims.sub, email: claims.email ?? null, role: row?.role ?? null, aal: claims.aal ?? "aal1" };
}

// Every console Function: super_admin only. aal2 (TOTP) is for Approve once decision D11 is confirmed.
export async function requireSuperAdmin(req, { aal2 = false } = {}) {
  const user = await requireUser(req);
  if (user.role !== "super_admin") {
    console.log(`[auth] user=${user.userId} verdict=not_super_admin`);
    throw authError("not_super_admin");
  }
  if (aal2 && user.aal !== "aal2") throw authError("mfa_required");
  return user;
}

// Proposal signing key. PROPOSAL_SIGNING_SECRET replaces SESSION_SECRET (D10); the old name still works
// during the cut-over so nothing breaks before the owner renames it in Netlify.
export function signingSecret() {
  const v = process.env.PROPOSAL_SIGNING_SECRET || process.env.SESSION_SECRET;
  if (!v) throw new HttpError(503, "Not set up yet: PROPOSAL_SIGNING_SECRET missing in Netlify environment variables.");
  return v;
}
