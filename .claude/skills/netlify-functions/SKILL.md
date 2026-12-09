---
name: netlify-functions
description: "Write and review Netlify Functions for the Miami Coffee Shop Menu: modern default-export handlers with config.path, streaming, background jobs, code-based rate limits, error handling and the 60-second, 15-minute and payload limits. Use for /api/availability, /api/staff/*, /api/agents/*, /api/nutrition/estimate or any new Function."
---

# Netlify Functions

Source: `docs/03-architecture.md` "Functions and limits". Check docs.netlify.com/build/functions before relying on a detail.

## Shape

```ts
// netlify/functions/<name>.mts
import type { Config, Context } from "@netlify/functions";
export default async (req: Request, context: Context) => {
  // method → auth → validate input → work → Response
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
};
export const config: Config = { path: "/api/<name>", method: ["GET", "POST"] };
```

- Shared code in `netlify/functions/_lib/` (session, sign, allowlist, github, claude, fdc, schema), imported, never copied.
- Read secrets with `process.env.NAME` inside the handler. Never log or return them.

## Our Functions

`availability` (GET public, POST staff) · `staff-auth` (login/logout, rate-limited) · `agents-list` · `agents-chat` (streams, rate-limited) · `agents-job` (background) · `nutrition-estimate` (staff) · `agents-approve` (owner passphrase step-up).

## Limits

| Limit | Value |
|---|---|
| Sync and streaming run time | **60 s**, not configurable. Streamed response ≤ 20 MB |
| Background run time | **15 min**. Answers 202, retries after 1 then 2 min, no streaming. Payload ≤ 256 KB |
| Buffered payload | 6 MB (binary ≈ 4.5 MB after Base64) |
| Memory | 1024 MB |
| Code-based rate limits | `config.rateLimit`, window ≤ 180 s. **Free plan: 2 rules** (`/api/staff/login`, `/api/agents/chat`). Over → 429 |

## Every handler must

1. Reject wrong methods (405) and bad input (400) with a short JSON error.
2. Check the session first on staff routes and the owner passphrase on Approve (`secrets-and-sessions`). Check `Origin` on every POST.
3. Set `AbortSignal.timeout()` on every outbound fetch (≈ 8 s USDA, ≈ 55 s Claude).
4. Set its own `Cache-Control` and `X-Content-Type-Options: nosniff`. Netlify custom headers don't apply to Function responses.
5. Make background jobs idempotent (check `jobs/<id>` and skip finished steps).
6. Have tests with mocked `fetch` and a mocked Blobs store (`test-automation`).
