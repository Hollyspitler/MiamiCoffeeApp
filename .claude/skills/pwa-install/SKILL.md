---
name: pwa-install
description: "Write and check the web app manifest, icons (192, 512, maskable, 180 apple-touch), iOS meta tags, the Android install button and the iOS Share-menu install hint for the Miami Coffee Co. PWA. Use for anything about installing the app or how it looks on the home screen."
---

# PWA manifest and install

Source: `docs/02-pwa-installability.md`. Recheck MDN and Chrome docs if anything seems off.

## Must have

- `public/manifest.webmanifest` linked from **every** page.
- `name` "Miami Coffee Co.", `short_name` ≤ ~12 characters, `id` "/", `start_url` "/?source=pwa", `scope` "/", `display` "standalone", `background_color`, `theme_color`.
- Icons: 192 × 192 and 512 × 512 PNG, plus a 512 maskable with the logo inside the safe zone. `apple-touch-icon` 180 × 180.
- Served over HTTPS (Netlify does this).
- iOS tags: `apple-touch-icon`, `apple-mobile-web-app-title`, `theme-color`, viewport with `viewport-fit=cover` (never disable zoom).

## Install UX

- **Android / Chromium:** catch `beforeinstallprompt`, `preventDefault()`, show our "Install app" button, call `prompt()` on tap, hide after.
- **iPhone:** no install event. If not standalone (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`), show a dismissible hint: "Install: tap Share, then Add to Home Screen". Remember dismissal in `localStorage` (in try/catch).
- The installed iOS app has **separate storage** from Safari, so the owner signs in again there.

## Check

DevTools → Application → Manifest shows no errors. Then do a real install on Android and iPhone (see `real-device-testing`).
