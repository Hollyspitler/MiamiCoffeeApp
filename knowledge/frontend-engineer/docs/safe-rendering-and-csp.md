# Safe rendering and Content Security Policy

Sources (checked 2026-12-09):
- MDN, `Element.innerHTML` (Security considerations): https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML
- MDN, Content Security Policy guide: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP

## innerHTML is the classic XSS door (MDN)

- MDN calls `innerHTML` "probably the most common vector" for cross-site scripting.
- Injected `<script>` elements don't run, but **event-handler attributes do**: `el.innerHTML = "<img src='x' onerror='alert(1)'>"` runs the code.
- For plain text, MDN says to use **`Node.textContent`**, so the string is never parsed as HTML.
- If HTML is truly needed, MDN points to Trusted Types (`require-trusted-types-for` CSP directive) and a sanitizing transform.

**Our rule:** menu names, descriptions, prices, allergens, alt text and agent replies are text, so they're set with `textContent` or created with `document.createElement`. `innerHTML` is never used with data.

## CSP (MDN)

- CSP is a set of browser restrictions sent by the site, mainly against XSS (also clickjacking).
- `default-src 'self'`: only same-origin resources unless a more specific directive says otherwise.
- `script-src`, `img-src`, `connect-src`: per-type sources. `img-src 'self' data:` allows our images and data URLs.
- `frame-ancestors 'none'`: MDN recommends it unless the site must be embeddable (stops clickjacking).
- `base-uri`: restricts `<base>`. We use `'self'`.
- **Avoid `'unsafe-inline'`.** MDN says it "defeats much of the purpose of having a CSP". With `default-src`/`script-src` set, **inline event handlers (`onclick=…`) are blocked**. Use `addEventListener()` in module files.
- `Content-Security-Policy-Report-Only` tests a new policy without enforcing it. It can't be sent via `<meta>`.

## Our policy (from docs/03, set in netlify.toml for static files)

```
default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'
```

So: no inline `<script>` blocks, no `on*=` attributes, no third-party scripts, no direct calls from the browser to Anthropic, GitHub or USDA FoodData Central. Netlify's `[[headers]]` cover static files only. If a Function ever returns HTML, it must send its own CSP header.

See `examples/02-render-safely.mjs`.
