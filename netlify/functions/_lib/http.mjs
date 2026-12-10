// Response helpers. netlify.toml [[headers]] don't apply to Function responses, so every
// Function sets its own Cache-Control and security headers here.

export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export function json(body, { status = 200, cache = "no-store", headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache, ...SECURITY_HEADERS, ...headers },
  });
}

export const error = (status, message, extra = {}) =>
  json({ error: message, ...extra }, { status, headers: status === 401 ? { "WWW-Authenticate": "Bearer" } : {} });

export function methodNotAllowed(allow) {
  return json({ error: "method not allowed" }, { status: 405, headers: { Allow: allow } });
}

// Every POST must come from our own origin (the console sends its token in a header, not a cookie,
// so this is defence in depth).
export function sameOrigin(req) {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origin = req.headers.get("origin");
  return Boolean(origin) && origin === new URL(req.url).origin;
}

export async function readJson(req, maxBytes = 256 * 1024) {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "request too large");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "invalid JSON");
  }
}

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Wrap a handler: turn HttpError into JSON, and log only ids and verdicts (never bodies or secrets).
export function handle(name, fn) {
  return async (req, context) => {
    try {
      return await fn(req, context);
    } catch (e) {
      if (e instanceof HttpError) return error(e.status, e.message, e.code ? { code: e.code } : {});
      console.error(`[${name}] failed: ${e?.name ?? "Error"}${e?.status ? ` status=${e.status}` : ""}`);
      return error(500, "Something went wrong. Try again in a minute.");
    }
  };
}

// Required server configuration. Never echo values, only which names are missing.
export function requireEnv(...names) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new HttpError(503, `Not set up yet: ${missing.join(", ")} missing in Netlify environment variables.`);
  return Object.fromEntries(names.map((n) => [n, process.env[n]]));
}
