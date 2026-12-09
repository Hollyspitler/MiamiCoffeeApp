# Knowledge: Mobile and PWA engineer (`pwa-mobile-engineer`)

`pwa-mobile-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [install-ios-and-android.md](docs/install-ios-and-android.md): Installing on iPhone and Android
  - Source: https://web.dev/learn/pwa/installation
  - Source: https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event
  - Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- [service-worker.md](docs/service-worker.md): Service worker: lifecycle, caching, updates
  - Source: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
  - Source: https://web.dev/learn/pwa/serving
- [web-app-manifest.md](docs/web-app-manifest.md): Web app manifest
  - Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
  - Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable

## Worked examples (`examples/`)

- [01-check-manifest.mjs](examples/01-check-manifest.mjs): check a manifest against MDN's Chromium installability minimum plus our iOS needs. Run from the repo root: `node knowledge/pwa-mobile-engineer/examples/01-check-manifest.mjs`. **Ran and passed 2026-12-09**
- [02-sw-routing.mjs](examples/02-sw-routing.mjs): our service-worker route table (menu, photos, availability, signed-in console routes, Supabase passthrough) as a pure, testable function, plus the photo-cache cap. Run from the repo root: `node knowledge/pwa-mobile-engineer/examples/02-sw-routing.mjs`. **Ran and passed 2026-12-09**
- [03-install-ui.mjs](examples/03-install-ui.mjs): decide which install UI to show: Android button, iOS hint, or nothing. Run from the repo root: `node knowledge/pwa-mobile-engineer/examples/03-install-ui.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
