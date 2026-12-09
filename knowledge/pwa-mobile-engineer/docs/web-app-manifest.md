# Web app manifest

Sources (checked 2026-12-09):
- MDN, Web application manifest: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable

## File and linking

- The spec registers the extension `.webmanifest`, served as `Content-Type: application/manifest+json`. Browsers also accept `.json` served as `application/json`.
- Link it in the `<head>` of **every** page: `<link rel="manifest" href="/manifest.webmanifest">`.
- Only if the manifest needs credentials, add `crossorigin="use-credentials"`. We don't need it.

## Members (MDN list), with how we use them

| Member | Use in our app |
|---|---|
| `name` / `short_name` | "Miami Coffee Co." / "Miami Coffee" (home-screen label, keep it short) |
| `icons` | 192 and 512 PNG, plus a 512 `purpose: "maskable"` |
| `start_url` | `/?source=pwa` |
| `id` | `/`, the stable identity even if `start_url` changes |
| `scope` | `/` |
| `display` / `display_override` | `standalone` |
| `background_color` / `theme_color` | Splash background / OS UI colour (from Sable's tokens) |
| `description`, `categories`, `screenshots` | Optional install-UI polish |
| `shortcuts` | "Menu", "Hours & location" (Android/desktop only) |
| `orientation`, `launch_handler`, `share_target`, `file_handlers`, `protocol_handlers`, `note_taking`, `related_applications`, `prefer_related_applications`, `scope_extensions`, `serviceworker`, `*_localized` | Not needed for v1 |

MDN notes that `dir`, `lang` and `iarc_rating_id` are not implemented.

## Chromium installability minimum (MDN "Making PWAs installable")

- `name` or `short_name`
- `icons` including **192 px and 512 px**
- `start_url`
- `display` and/or `display_override`
- `prefer_related_applications` absent or `false`
- Served from a secure context (HTTPS or `localhost`)

## MDN's example (shape)

```json
{
  "short_name": "MDN", "name": "MDN Web Docs",
  "icons": [ { "src": "/favicon-192x192.png", "sizes": "192x192", "type": "image/png" },
             { "src": "/favicon-512x512.png", "sizes": "512x512", "type": "image/png" } ],
  "start_url": ".", "display": "standalone", "theme_color": "black", "background_color": "white"
}
```

Our full manifest is in `docs/02-pwa-installability.md`. `examples/01-check-manifest.mjs` checks it against the rules above.
