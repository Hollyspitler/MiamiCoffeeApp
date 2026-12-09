// GET  /api/staff/me     → { role, name } (and refreshes the idle timeout) or 401
// POST /api/staff/logout → clears the session cookie
import { json, error, methodNotAllowed, handle, sameOrigin } from "./_lib/http.mjs";
import { clearCookie, requireSession } from "./_lib/session.mjs";

export default handle("staff-session", async (req) => {
  const action = new URL(req.url).pathname.split("/").pop();
  if (action === "me") {
    if (req.method !== "GET") return methodNotAllowed("GET");
    const { session, setCookie } = requireSession(req);
    return json({ role: session.role, name: session.name }, { headers: { "Set-Cookie": setCookie } });
  }
  if (req.method !== "POST") return methodNotAllowed("POST");
  if (!sameOrigin(req)) return error(403, "cross-origin request refused");
  return json({ ok: true }, { headers: { "Set-Cookie": clearCookie() } });
});

export const config = { path: ["/api/staff/me", "/api/staff/logout"] };
