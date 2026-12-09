# Custom headers and environment variables

Sources (checked 2026-12-09):
- Custom headers: https://docs.netlify.com/manage/routing/headers/
- Environment variables overview: https://docs.netlify.com/build/environment-variables/overview/
- Secrets Controller: https://docs.netlify.com/build/environment-variables/secrets-controller/

## Custom headers

Two ways (both work, pick one, and we use `netlify.toml`):

```toml
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
```

or a `_headers` file in the **publish directory** (`public/_headers`):

```
/*
  X-Frame-Options: DENY
```

- Path matching: `*` matches anything inside a segment. `:name` placeholders must start a segment. You can't mix the two in one segment.
- Multi-value headers: a multiline string in TOML (or repeated lines in `_headers`), collapsed to one comma-separated header.
- **Headers apply only to files Netlify serves itself. They do NOT apply to Function responses** (or proxied content). **Every Function must set its own security headers** (`Cache-Control`, `Content-Type`, `X-Content-Type-Options`, and for any HTML a CSP).
- Netlify ignores some headers it manages: `Content-Length`, `Content-Encoding`, `Date`, `Location` (use redirects), `Server`, `Set-Cookie` (may be overridden by Netlify's cookie handling), etc. Set cookies from Functions (`context.cookies.set` or a `Set-Cookie` response header), not in `netlify.toml`.
- Headers can't be scoped per deploy context by default. The documented workaround is copying a per-context `_headers` file in that context's build command.
- Basic-auth password protection via headers is **Pro/Enterprise only**. That's another reason our owner sign-in is done in a Function on the Free plan (D2).

## Environment variables

- **Scopes** (Builds, Functions, Runtime, Post processing): restricting them is **Pro and Enterprise only**. On Free (D2), every variable applies to all scopes.
- **Deploy contexts:** you can set a different value per context (Production, Deploy Previews, Branch deploys, Preview server, Local development). The overview page states no plan limit for this. `GITHUB_TOKEN` = **Production only**.
- **Secrets Controller:** mark values "Contains secret values". The page doesn't state which plans include it. Secret values must be set for explicit contexts and scopes, can't use the Post processing scope, and are write-only in UI, CLI and API (the flag can't be removed). Only code running on Netlify (builds, functions, edge functions) sees the unmasked value. The `dev` context is exempt.
- Values in `netlify.toml` override the UI, and the file is committed and public. **No secrets there, ever.**
- After changing a variable, redeploy so Functions pick it up.

See `examples/02-check-netlify-toml.mjs`.
