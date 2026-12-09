---
name: real-device-testing
description: "Install and test the Miami Coffee Co. PWA on a real iPhone and Android phone: icon, name, standalone launch, offline, owner sign-in inside the installed app, VoiceOver and TalkBack. Use before launch, after manifest, icon, service-worker or console changes, and when a phone-only bug is reported."
---

# Real-device testing

Emulators miss install, storage and screen-reader behaviour, so check on real phones.

## iPhone (Safari, plus one other iOS browser on iOS 16.4+)

1. Open the production URL. Share → **Add to Home Screen**. Check the name fits and the 180 px icon is sharp.
2. Launch from the icon: no browser UI, status bar colour right, safe areas respected (notch, home bar).
3. Sign in to the console **inside the installed app** (separate storage from Safari).
4. Airplane mode → reopen → shell, menu and last weather "as of" show.
5. VoiceOver: read Today, Menu, Visit. The pick is announced with its style word. Buttons are named.

## Android (Chrome)

1. Install via our button and via the browser menu. The icon is not clipped (maskable).
2. Long-press the icon → shortcuts Menu, Hours & location.
3. Offline reopen as above. TalkBack pass.

## After a deploy

Reopen the installed app and confirm the new content appears (cache version bump).

## Report

| Device / OS / browser | Step | Pass/Fail | Notes / screenshot |
|---|---|---|---|

If you can't hold a device yourself, write the exact checklist for the owner to run and ask for screenshots.
