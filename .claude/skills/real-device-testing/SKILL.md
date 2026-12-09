---
name: real-device-testing
description: "Install and test the Miami Coffee Shop Menu PWA on a real iPhone and Android phone: icon, name, standalone launch, offline menu and photos, menu-update prompt, console sign-in (Supabase, email + password and Google) inside the installed app, VoiceOver and TalkBack reading item cards and allergens in both languages. Use before launch, after manifest, icon, service-worker or console changes, and when a phone-only bug is reported."
---

# Real-device testing

Emulators miss install, storage and screen-reader behaviour, so check on real phones.

## iPhone (Safari, plus one other iOS browser on iOS 16.4+)

1. Open the production URL. Share → **Add to Home Screen**. Name fits, 180 px icon sharp.
2. Launch from the icon: no browser UI, safe areas respected (notch, home bar).
3. Sign in to the console **inside the installed app** (separate storage from Safari).
4. Airplane mode → reopen → shell, menu and cached photos show. Availability says "may be out of date".
5. VoiceOver: an item card reads name, sizes ("12 ounces, $5.75, 210 calories"), "Contains: milk", "Sold out today". Switch to Spanish and repeat: Spanish pronunciation means `lang` is right.

## Android (Chrome)

1. Install via our button and via the browser menu. Icon not clipped (maskable).
2. Long-press the icon → shortcuts Drinks and Food.
3. Offline reopen as above. TalkBack pass on filters (chips announce pressed state, result count announced).

## After a deploy

Reopen the installed app → "Menu updated — tap to refresh" → the change appears.

## Report

| Device / OS / browser | Step | Pass/Fail | Notes / screenshot |
|---|---|---|---|

If you can't hold a device, write the exact checklist for the owner and ask for screenshots.
