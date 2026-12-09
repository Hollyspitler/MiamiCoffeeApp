// POST /api/staff/login  { name, password } → staff session (staff password) or owner session (owner passphrase).
// Rate-limited per IP (Netlify code-based rule, 10 per 60 s). scrypt makes each guess slow on top of that.
// Sign-out and "who am I" live in staff-session.mjs so they don't count against this limit.
import { json, error, methodNotAllowed, readJson, handle, requireEnv, sameOrigin } from "./_lib/http.mjs";
import { verifySecret } from "./_lib/passwords.mjs";
import { newSession } from "./_lib/session.mjs";

export default handle("staff-auth", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  if (!sameOrigin(req)) return error(403, "cross-origin request refused");

  const { SESSION_SECRET, STAFF_PASSWORD_HASH, OWNER_PASSPHRASE_HASH } = requireEnv("SESSION_SECRET", "STAFF_PASSWORD_HASH", "OWNER_PASSPHRASE_HASH");
  const body = await readJson(req, 2048);
  const name = String(body.name ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 40);
  const password = String(body.password ?? "");
  if (!name) return error(400, "Please type your name.");
  if (!password || password.length > 200) return error(401, "That password didn't work.");
  // Check both so timing doesn't reveal which one matched.
  const [isOwner, isStaff] = await Promise.all([verifySecret(password, OWNER_PASSPHRASE_HASH), verifySecret(password, STAFF_PASSWORD_HASH)]);
  const role = isOwner ? "owner" : isStaff ? "staff" : null;
  if (!role) {
    console.log("[staff-auth] login failed");
    return error(401, "That password didn't work.");
  }
  const { setCookie } = newSession(role, role === "owner" ? `${name} (owner)` : `${name} (staff)`, SESSION_SECRET);
  console.log(`[staff-auth] login ok role=${role}`);
  return json({ role, name }, { headers: { "Set-Cookie": setCookie } });
});

export const config = {
  path: "/api/staff/login",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
