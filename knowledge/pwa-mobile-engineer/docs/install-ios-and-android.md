# Installing on iPhone and Android

Sources (checked 2026-12-09):
- web.dev, Learn PWA: Installation: https://web.dev/learn/pwa/installation
- MDN, `beforeinstallprompt` event: https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event
- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable

## Android (web.dev)

- Chrome (with Google Mobile Services) and Samsung Internet (on Samsung devices) install a **WebAPK**: a real Android package with a launcher icon, listed under Settings → Apps. It can update its icon and metadata, and can't be installed twice.
- Firefox, Edge, Opera, Brave, and Samsung Internet on other devices create **shortcuts** instead, with no launcher icon and none of the install-only capabilities.
- The prompt varies: "Install" or "Add to Home Screen", as a mini-infobar or a dialog.

### Our install button (MDN pattern)

`beforeinstallprompt` fires when the browser decides the site is installable, usually on page load but with no guaranteed time. MDN marks it **Limited availability (not Baseline)**, so it doesn't fire in every browser and never on iOS.

```js
let installPrompt = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();              // stop the browser's own UI on some platforms
  installPrompt = e;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  const result = await installPrompt.prompt();   // resolves with the user's choice
  console.log(result.outcome);                    // "accepted" | "dismissed"
  installPrompt = null;
  installButton.hidden = true;
});
```

## iPhone and iPad (web.dev)

- **No install prompt.** Users open the **Share** menu → **Add to Home Screen** → can edit the name → **Add**.
- Provide `<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">`. Without it, iOS uses a screenshot of the page as the icon.
- Only `standalone` display works (`minimal-ui` falls back to a browser shortcut, `fullscreen` to standalone).
- The same app can be added several times, and **each install has isolated storage**. Cookies and `localStorage` from Safari aren't there, so the owner signs in again inside the installed app.
- Badging and app shortcuts aren't supported.

So we show our own short hint to iPhone visitors who aren't in standalone mode: "Install: tap Share, then Add to Home Screen". See `examples/03-install-ui.mjs`.

## Desktop (for completeness)

Chrome and Edge install from an address-bar badge (Windows, macOS, Linux, ChromeOS). Safari on macOS doesn't support installing PWAs, per web.dev's installation page.
