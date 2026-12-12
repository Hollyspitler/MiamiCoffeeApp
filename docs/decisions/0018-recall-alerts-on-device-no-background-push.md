# 0018. Recall alerts: on-device matching, shown when the app opens; no background push yet

Date: 2026-12-12 · Status: **proposed** · Deciders: owner · Owner: Holly

**Recommendation:** accept the on-device version for the pitch; treat true background push as a later, separate decision. **Confidence:** High for what is built; Medium for the push estimate. **Decide by:** before launch, not before the class demo.

## Context

Customers can Save items. When the menu changes an allergen fact on something they saved, they should hear about it. The privacy rule is strict: saved items and allergy lists never leave the phone.

## What is built

- Saved items live in `localStorage` (`recallSaved`), with a snapshot of each item's allergen data (contains, may contain, and the same for every option it offers) in `recallSnaps`.
- When the app loads a new `data/menu.json` (the service worker refreshes it) or comes back to the foreground, `public/js/recall-core.js` compares the saved items with the snapshot. Only additions alert.
- An in-app banner says "A recipe changed: ... Check before you reorder." If the customer tapped "Turn on recipe-change alerts" (the only moment the browser permission is requested) the service worker also shows a system notification through `registration.showNotification`.
- Nothing is sent anywhere. The server never learns who saved what.
- The #demo page has "Simulate a recipe change", which changes a saved item in the demo menu only.

## What is NOT built (be honest about it)

- **True background push (Web Push with VAPID keys) is not implemented.** Alerts appear when the app is opened or refreshed, not while it is closed.
- Why not yet: Web Push needs a stored subscription per device, which is customer data on a server, plus VAPID keys in Netlify env vars, a sender Function and a subscriptions store (Netlify Blobs would do). iOS also needs the app installed to the Home Screen. Every one of these changes the privacy story ("nothing leaves your phone"), so it needs its own decision memo.

## Consequences

Good: private, free, no new service, works offline. Limit: a customer who never opens the app hears nothing until they do. The UI and the docs say so in plain words.
