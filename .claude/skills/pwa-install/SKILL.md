---
name: pwa-install
description: "Write and check the web app manifest, icons (192, 512, maskable, 180 apple-touch), iOS meta tags, the Android install button and the iOS Share-menu install hint for the Miami Coffee Shop Menu PWA. Use for anything about installing the app or how it looks on the home screen."
---

# PWA manifest and install

Source: `docs/02-installability-and-offline.md`. Recheck MDN and Chrome docs if anything seems off.

## Must have

- `public/manifest.webmanifest` (`application/manifest+json`) linked from **every** page.
- `name` "Miami Coffee Co. Menu", `short_name` "Coffee Menu", `id` "/", `start_url` "/?source=pwa", `scope` "/", `display` "standalone", `background_color`, `theme_color`, shortcuts Drinks (`/#drinks`) and Food (`/#food`).
- Icons: 192 and 512 PNG, plus a 512 **maskable** with the logo in the safe zone. `apple-touch-icon` 180 × 180.
- iOS: `apple-touch-icon`, `apple-mobile-web-app-title`, `theme-color`, viewport with `viewport-fit=cover`. Never disable zoom.

## Install UX

- **Android / Chromium:** catch `beforeinstallprompt`, `preventDefault()`, show an "Install app" button, call `prompt()` on tap, hide after.
- **iPhone:** no event. If not standalone (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`), show a dismissible hint: "Install: tap Share, then Add to Home Screen". Remember dismissal in `localStorage` (in try/catch).
- The installed iOS app has **separate storage** from Safari, so staff sign in again there.

## Check

DevTools → Application → Manifest shows no errors. Then install on a real Android phone and iPhone (`real-device-testing`).
