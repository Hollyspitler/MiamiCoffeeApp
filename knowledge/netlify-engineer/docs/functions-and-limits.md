# Netlify Functions: files, syntax, routing, limits

Sources (checked 2026-12-09):
- Get started with Functions: https://docs.netlify.com/build/functions/get-started/
- Functions API: https://docs.netlify.com/build/functions/api/
- Functions configuration (limits, runtime, bundling): https://docs.netlify.com/build/functions/configuration/

## Files and syntax

- Default directory: **`netlify/functions/`**. A file can sit directly there, or in a subfolder whose entry file is `index` or matches the folder name (`hello/hello.mts` or `hello/index.mts` both make a function `hello`).
- TypeScript `.mts`, JavaScript `.mjs`. If `items.js` and `items.ts` both exist, the JS one deploys and the TS one is ignored.
- Handler: gets a web `Request` and a Netlify `Context`, returns a web `Response`:
  ```ts
  import type { Config, Context } from "@netlify/functions";
  export default async (req: Request, context: Context) => new Response("Hello, world!");
  export const config: Config = { path: "/hello" };
  ```
- `@netlify/functions` provides the types (optional for JS).

## `config` options

| Option | Use |
|---|---|
| `path` (string or array, starts with `/`) | Custom route, e.g. `/api/availability` |
| `method` | Restrict to `GET`, `POST`, etc. |
| `excludedPath` | Paths to skip even if `path` matches |
| `preferStatic` | Run only when no static file matches |
| `background`, `schedule`, `memory`, `vcpu`, `region` | Other modes and settings (memory/vcpu need paid plans) |
| `rateLimit` | `{ windowLimit, windowSize (s), aggregateBy: "ip" \| "domain", action: "rate_limit" \| "rewrite", to }`. Check plan availability before relying on it for the login route |

## Context

`context.ip`, `context.geo`, `context.requestId`, `context.site` (`id`, `name`, `url`), `context.deploy` (`context`, `id`, `published`, …), `context.cookies` (`get`, `set`, `delete`). `netlify.app` is on the Public Suffix List, so cookies can't span subdomains there, which doesn't affect us.

Read env vars with `process.env.NAME` (the form the API page shows).

## Limits

| Limit | Value | Configurable |
|---|---|---|
| Synchronous execution | **60 s** | No |
| Streaming | **60 s** and **20 MB** response | No |
| Scheduled execution | 30 s | No |
| Background execution | 15 min | No |
| Buffered request/response | **6 MB** | No |
| Background payload | 256 KB | No |
| Binary request (Base64, ~30% overhead) | ≈ 4.5 MB | No |
| Memory | 1024 MB default. 1024–4096 MB on credit-based Pro/Enterprise only | Not on Free (D2) |

## Node runtime

Functions deployed after 2023-05-15 use the build's Node version if it's a valid AWS Lambda runtime not due for deprecation within two months. Otherwise the default is **Node.js 24**. Override with the env var `AWS_LAMBDA_JS_RUNTIME` (e.g. `nodejs24.x`). **This can't be set in `netlify.toml`**, only in the UI, CLI or API. Pin `"engines": {"node": ">=22"}` in `package.json` and set `NODE_VERSION` for builds.

## Bundling (`netlify.toml`)

```toml
[functions]
  node_bundler = "esbuild"
  included_files = ["files/*.md"]   # extra files to ship with functions
```

We don't need `included_files`, because the agent list is generated into a JS module that the bundler picks up automatically.

See `examples/01-function-handler.mjs` and `examples/03-streaming-function.mjs`.
