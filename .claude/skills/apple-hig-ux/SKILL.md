---
name: apple-hig-ux
description: "Apply Apple's Human Interface Guidelines to the Miami Coffee Co. web app so it feels native on iPhone: tab bar navigation, clear hierarchy, 44 pt touch targets, safe areas, familiar iOS patterns and plain microcopy. Use for flows, navigation, layout, empty, error and loading states, and the owner's console flow."
---

# Apple HIG UX

Check the current HIG (developer.apple.com/design/human-interface-guidelines) for any pattern you rely on.

## Structure

- **Tab bar** at the bottom with 3–4 tabs: Today (drink pick + open-now), Menu, Visit (hours, map, call). The owner's Console is reached from a discreet link, not a tab.
- One primary action per screen. Large title at the top of each tab.
- Respect safe areas: `padding: env(safe-area-inset-*)` with `viewport-fit=cover`.

## Touch and type

- Targets **≥ 44 × 44 pt** with spacing. Body text ≥ 17 px and supports text zoom (rem units). Never block pinch-zoom.
- System font stack (`-apple-system, system-ui, …`), which gives SF on Apple devices.

## Flows to design

1. First visit → see today's pick within one screen → menu → visit.
2. Install hint (iOS) / Install button (Android). Dismissible, never blocking.
3. Weather unavailable → pick still shown, no scary error.
4. Offline → cached content with an "as of" time.
5. Owner: sign in → pick agent → chat → proposal card → review diff → Approve with passphrase → "Deploying" → done. Reject is just as easy as Approve.

## Microcopy

Short, warm, local, bilingual-ready. Verbs on buttons ("Get directions", "Call us", "Approve and publish"). Say what happens next ("This publishes to the live app in about a minute" only once that timing is measured).

## Deliver

User flow (steps), wireframes or annotated layouts, copy table (EN/ES), states (empty, loading, error, offline), and accessibility notes.
