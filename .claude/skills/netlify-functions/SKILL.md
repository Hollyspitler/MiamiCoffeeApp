---
name: netlify-functions
description: "Write and review Netlify Functions for the Miami Coffee Co. app: modern default-export handlers with config.path, streaming responses, error handling and the 60-second and 6 MB limits. Use for /api/weather, /api/auth/*, /api/agents* or any new Function."
---

# Netlify Functions

Check details against docs.netlify.com/build/functions before relying on them.

## Shape

```ts
// netlify/functions/<name>.mts
import type { Config, Context } from "@netlify/functions";
export default async (req: Request, context: Context) => {
  // validate input → do work → return a Response
  return Response.json({ ok: true });
};
export const config: Config = { path: "/api/<name>", method: "GET" };
```

- Shared code lives in `netlify/functions/_lib/` and is imported, never duplicated.
- Read secrets with `process.env.NAME` inside the handler. Never log them.

## Limits that shape every Function

| Limit | Value |
|---|---|
| Synchronous and streaming run time | 60 s, not configurable |
| Buffered request/response | 6 MB |
| Streamed response | 20 MB |
| Memory | 1024 MB (Free plan can't change it) |

- Set an `AbortSignal.timeout()` on every outbound `fetch` (3 s for weather, about 55 s for Claude).
- Stream long outputs (`new Response(readableStream, { headers: { "Content-Type": "text/event-stream" } })`).

## Every handler must

1. Reject wrong methods (405) and bad input (400) with a short JSON error.
2. Check auth first for owner routes (see `secrets-and-sessions`).
3. Return a safe fallback instead of a 500 to customers (weather → default pick).
4. Set `Cache-Control` on purpose: `public, max-age=900` for weather, `no-store` for anything owner-only.
5. Have unit tests with mocked `fetch` (see `test-automation`).
