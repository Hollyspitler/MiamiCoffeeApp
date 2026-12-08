# 2. Making the app installable on iPhone and Android

## Summary

| Requirement | Android (Chrome, Samsung Internet, Edge) | iPhone (iOS / iPadOS) |
|---|---|---|
| HTTPS | Required (Netlify gives it automatically) | Required |
| Web app manifest | Required, with the members below | Used for name, start URL and display. Add Apple tags as a fallback |
| Icons | 192 × 192 and 512 × 512 PNG in the manifest | `apple-touch-icon` (180 × 180 PNG) |
| Service worker | **Not** required to install (Chrome 108+ mobile). Still recommended for offline | Not required |
| How users install | Browser install prompt/menu, or our own button via `beforeinstallprompt` | Share menu → **Add to Home Screen**. No install event |

## Android / Chromium: required manifest members

MDN lists these for Chromium-based browsers:

- `name` or `short_name`
- `icons`, including a **192px** and a **512px** icon
- `start_url`
- `display` and/or `display_override`
- `prefer_related_applications` set to `false` or left out

The app must be served over `https` (or `localhost` during development). Link the manifest from **every** page:

```html
<link rel="manifest" href="/manifest.webmanifest" />
```

### Our manifest

```json
{
  "name": "Miami Coffee Co.",
  "short_name": "Miami Coffee",
  "description": "Menu, hours, location and today's drink pick.",
  "id": "/",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "background_color": "#FFF8F0",
  "theme_color": "#3B2416",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "shortcuts": [
    { "name": "Menu", "url": "/#menu" },
    { "name": "Hours & location", "url": "/#visit" }
  ]
}
```

- Keep `short_name` short (about 12 characters). It's the label under the home-screen icon and gets cut off on a phone.
- The maskable icon keeps the logo inside the central safe zone, so Android's round or squircle mask doesn't clip it.
- App shortcuts appear on Android (WebAPK) and desktop when someone long-presses the icon.
- Brand colours above are placeholders.

### Custom install button (Android only)

Chrome fires `beforeinstallprompt` on `window` once the app is installable. Call `preventDefault()`, keep the event, and call `prompt()` when the user taps our **Install app** button. iOS doesn't support this event, so hide the button there.

```js
let deferred;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  installBtn.hidden = true;
  deferred.prompt();
  deferred = null;
});
```

## iPhone / iPad

- iOS 16.4 and later: install from the **Share** menu in Safari, Chrome, Edge, Firefox and Orion. iOS 16.3 and earlier: Safari only. Every iOS browser uses WebKit, so they behave the same.
- What iOS makes is a **Web Clip**: a home-screen icon that opens in its own container with **separate storage** from Safari. Anything saved in Safari (like a login cookie) isn't there in the installed app. That doesn't matter for customers since there's no login, but the owner signs in to the Agent Console separately in the installed app.
- iOS doesn't build a splash screen from the manifest (Android does). Optional: `apple-touch-startup-image` links, one per screen size.
- Add these tags to `<head>`:

```html
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png" />
<meta name="apple-mobile-web-app-title" content="Miami Coffee" />
<meta name="theme-color" content="#3B2416" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

- Because iOS has no install prompt, show a small dismissible hint for iPhone users who aren't yet in standalone mode: "Install: tap Share, then Add to Home Screen". Detect standalone with `matchMedia('(display-mode: standalone)').matches || navigator.standalone`.

## Service worker (offline, not installability)

Chrome dropped the service-worker requirement for menu installs (mobile 108, desktop 112), and MDN says a service worker isn't required to install. We still add one so the installed app opens with no signal (inside a building, on the Metrorail):

- **Install:** pre-cache the app shell (`/`, CSS, JS, icons, `menu.json`) under a versioned cache name, like `mcc-v1`.
- **Activate:** delete caches whose name isn't the current version.
- **Fetch:**
  - App shell and images: **cache-first**.
  - `menu.json` and `hours.json`: **stale-while-revalidate**, so they show instantly and refresh in the background.
  - `/api/weather`: **network-first** with the cached copy as fallback, labelled "as of 9:15 am".
  - **Never cache `/api/agents*` or `/api/auth*`.** Owner traffic always goes to the network.
- Bump the cache version on every deploy (inject the commit SHA at build time) so customers don't get stuck on an old menu.

## Checking installability

Lighthouse removed its PWA category in v12. Use **Chrome DevTools → Application → Manifest** (it lists installability errors), plus a real install on one Android phone and one iPhone. See doc 5.

## Sources

- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- MDN, Offline service workers tutorial: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Tutorials/js13kGames/Offline_Service_workers
- Chrome, Revisiting installability criteria: https://developer.chrome.com/blog/update-install-criteria
- Lighthouse v12 release notes (PWA category removed): https://github.com/GoogleChrome/lighthouse/releases
- web.dev, PWA enhancements (shortcuts, iOS startup images): https://web.dev/learn/pwa/enhancements
- Apple, Configuring Web Applications (apple-touch-icon): https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html
- DZone, What Add to Home Screen really does on iOS (Web Clips, isolated storage): https://dzone.com/articles/ios-pwa-installation
