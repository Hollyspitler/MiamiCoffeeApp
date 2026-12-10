// Supabase Auth for the Agent Console (D8). Only the project URL and the publishable key, which
// scripts/build.mjs writes into /console/config.js from Netlify env vars. PKCE flow for Google and
// email links; the session lives in this browser's localStorage and refreshes itself.
import { createClient } from "/vendor/supabase-js.js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "/console/config.js";

export const configured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })
  : null;

export const consoleUrl = () => `${location.origin}/console/`;
export const resetUrl = () => `${location.origin}/console/reset/`;

export async function accessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// Plain words for Supabase Auth errors (codes from https://supabase.com/docs/guides/auth/debugging/error-codes).
export function authMessage(error) {
  const code = error?.code ?? error?.error_code ?? "";
  if (code === "invalid_credentials") return "That email and password don't match. Check them, or reset your password.";
  if (code === "email_not_confirmed") return "Confirm your email first: open the link we sent you.";
  if (code === "weak_password") return "Choose a longer password (at least 8 characters).";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Too many tries. Wait a few minutes and try again.";
  if (code === "otp_expired") return "That email link has expired or was already used. Ask for a new one.";
  if (code === "validation_failed" && /email/i.test(error?.message ?? "")) return "That doesn't look like an email address.";
  if (error?.name === "AuthRetryableFetchError" || error?.status >= 500) return "Sign-in is unavailable right now. Try again in a minute.";
  return error?.message || "Something went wrong. Try again.";
}

// An error Supabase put in the URL after a redirect (?error_description=… or #error_description=…).
export function urlError() {
  const q = new URLSearchParams(location.search), f = new URLSearchParams(location.hash.slice(1));
  const d = q.get("error_description") ?? f.get("error_description");
  return d ? d.replace(/\+/g, " ") : null;
}
