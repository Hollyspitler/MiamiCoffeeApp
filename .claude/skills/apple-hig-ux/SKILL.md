---
name: apple-hig-ux
description: "Apply Apple's Human Interface Guidelines to the Miami Coffee Shop Menu web app so it feels native on iPhone: tab bar navigation, clear hierarchy, 44 pt touch targets, safe areas, sheets for item detail, familiar search and filter patterns, and plain microcopy. Use for flows, navigation, layout, empty, error, loading and offline states, and the staff console flow."
---

# Apple HIG UX

Check the current HIG (developer.apple.com/design/human-interface-guidelines) for any pattern you rely on.

## Structure

- **Tab bar** at the bottom, 3 tabs: **Menu / Menú** (categories, item cards), **Search / Buscar** (search field, filter chips, results), **Info** (allergen notice, nutrition statements, tax line, language, about, USDA credit). The staff Console is a discreet link in Info, not a tab.
- Item detail opens as a **sheet** (sizes, options with price/calorie deltas and allergens, nutrition "available upon request" set).
- One primary action per screen. Large title on each tab. Safe areas with `env(safe-area-inset-*)` and `viewport-fit=cover`.

## Touch and type

Targets **≥ 44 × 44 pt** with spacing. Body ≥ 17 px, `rem` units, supports text zoom. Never block pinch-zoom. System font stack (`-apple-system, system-ui, …`).

## Flows to design

1. First visit → menu in one screen → open an item → see sizes, price, calories, allergens.
2. "Dairy-free drinks under 200 calories" → chips or typed query → results that name the qualifying sizes.
3. Language switch (EN ⇄ ES) keeps the place on the page.
4. Install hint (iOS) / Install button (Android). Dismissible, never blocking.
5. Offline → cached menu, "Availability may be out of date". "Menu updated — tap to refresh".
6. Console: sign in (email + password or Continue with Google; sign up and Forgot password one tap away) → a `user` sees "You don't have access to the Agent Console" → a `super_admin` picks agent → chat → proposal card → review diff → authenticator code if needed (D11) → Approve, or Reject (just as easy).

## Microcopy

Short, warm, local, bilingual. Verbs on buttons ("Show results", "Approve and publish"). Say what happens next, and only promise timings that were measured.

## Deliver

User flow (steps), annotated layouts or text wireframes, copy table (key · EN · ES), every state (empty, loading, error, offline, sold out), accessibility notes.
