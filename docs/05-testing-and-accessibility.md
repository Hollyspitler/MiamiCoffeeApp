# 5. Testing and accessibility

## Test layers

| Layer | Tool | What it covers | When it runs |
|---|---|---|---|
| Unit | Vitest (or `node:test`) | `pickDrink`, hours "open now", allowlist, HMAC sign/verify, session parsing | Every commit |
| Function | Vitest + mocked `fetch` | Each Function's responses, errors, auth checks | Every commit |
| End-to-end | Playwright against `netlify dev` | Customer flows, console flows, offline | Every commit (CI) |
| Accessibility | `@axe-core/playwright` + manual checks | WCAG 2.2 AA | Every commit + before launch |
| Install | Chrome DevTools + real phones | Manifest, icons, standalone launch | Before launch and after manifest/icon changes |

Agents' proposals can't touch tests or JS in v1 (see doc 4). The owner's developer, or a future CI agent with its own review, runs them.

## Unit tests that matter most

**`pickDrink` (the rules from doc 1)** is table-driven, one row per rule plus the edges:

| Case | Input | Expected |
|---|---|---|
| Extreme heat | feels 94, code 1 | iced, "stay hydrated" copy |
| Thunderstorm, warm-ish | feels 82, code 95 | hot |
| Thunderstorm, very hot | feels 92, code 95 | iced (rule 1 wins) |
| Cold front | feels 62, code 0 | hot |
| Rainy & mild | feels 76, code 63 | hot |
| Rainy but hot | feels 86, code 80 | iced |
| Mild morning | feels 75, 8 am | hot |
| Mild afternoon | feels 75, 3 pm | iced |
| Boundary | feels exactly 80 / 90 / 68 | matches the `≥` / `<` in the spec |
| API down | `null` | default iced latte, no weather claim |

Every result has an `alt` in the other style and a non-empty `reason`. Time tests use `America/New_York`, including a daylight-saving-change day.

**Security helpers:**

- Allowlist accepts `public/menu.json` and rejects `netlify.toml`, `public/sw.js`, `public/app.js`, `.claude/agents/x.md`, `../netlify.toml`, `/etc/passwd`, `public\\menu.json`, and an 11-file proposal.
- A proposal with one changed byte, an expired `exp`, or a signature from a different secret fails verification.
- Session cookie: rejects expired, tampered and missing cookies.

## Function tests (mock `fetch`)

- `/api/weather`: good Open-Meteo JSON → 200 + pick + `Cache-Control: public, max-age=900`. Open-Meteo 400 `{error:true}` or a timeout → 200 with the default pick and short cache. Never a 500 to customers.
- `/api/agents*` with no cookie → 401. Wrong `Origin` → 403.
- `/api/agents/chat`: a mocked Claude stream with `ping` events, an unknown event type and an `error` event is handled without crashing, and the client gets a clean error message.
- `/api/agents/approve`:
  - HEAD moved → 409 and **no** GitHub write.
  - Valid proposal → exactly one tree, one commit, one non-force ref update, in that order.
  - Wrong passphrase → 401 and no GitHub calls.

## End-to-end (Playwright, mobile viewports)

Use the iPhone and Pixel device presets:

1. Home loads. Drink pick, hours badge and menu are visible. "Weather data by Open-Meteo.com" credit is shown.
2. Weather API mocked to fail → page still shows a pick and no error banner.
3. Offline: load once, go offline, reload → app shell + menu still render (service worker).
4. Console: `/console` without signing in shows the sign-in form only. Sign in → agent list → send a message → streamed text appears.
5. Proposal: mocked agent returns `propose_change` → diff is shown → **Reject** sends no GitHub calls → **Approve** with passphrase calls approve once.

## Installability checks (manual, before launch)

- **Chrome DevTools → Application → Manifest:** no installability errors. Icons 192/512 and maskable preview look right. (Lighthouse removed its PWA category in v12, so use DevTools.)
- **Android (Chrome):** install from the menu and from our Install button. The icon looks right, it opens standalone, and the shortcuts work.
- **iPhone (Safari, plus one other iOS browser on 16.4+):** Share → Add to Home Screen. Check the 180px icon, the short name fits, it opens without browser UI, and the owner can sign in inside the installed app.
- After a deploy, the installed app picks up the new menu, which confirms the cache-version bump works.

## Accessibility: target WCAG 2.2 Level AA

WCAG 2.2 (October 2023) adds 9 success criteria to 2.1 and removes 4.1.1 Parsing. The ones most relevant to this app:

| Requirement | How we meet it |
|---|---|
| **2.5.8 Target Size (Minimum), AA**: targets at least 24 × 24 CSS px, or enough spacing | Make all buttons and links at least **44 × 44 px** (comfortable for thumbs, and meets 2.5.5 AAA too) |
| **2.4.11 Focus Not Obscured (Minimum), AA** | Sticky header/footer never covers the focused element. Use `scroll-padding-top` |
| Visible focus (2.4.7) | Never remove outlines without a replacement. Use a 2px+ high-contrast `:focus-visible` ring |
| Contrast (1.4.3 / 1.4.11) | Text at least 4.5:1, large text and UI parts at least 3:1. Check the brown/cream palette |
| Not colour alone (1.4.1) | Drink pick shows a word ("Iced"/"Hot") and an icon with alt text, not just blue/orange |
| Live updates (4.1.3) | Streaming chat area uses `aria-live="polite"`. Announce "Agent is typing" once, not per token |
| Names and labels (4.1.2, 3.3.2) | Every input has a `<label>`. Icon buttons get `aria-label` |
| Structure | One `<h1>`, logical headings (Menu, Hours, Visit). `<html lang="en">`. Landmarks (`header`, `main`, `nav`, `footer`) |
| Menu | Real lists/tables. Prices read correctly ("$4.50"). Dietary tags as text, not only emoji |
| Hours | "Open now — closes at 6 pm" as text. Times in 12-hour format with am/pm |
| Motion | Respect `prefers-reduced-motion`. No auto-playing animation |
| Zoom/reflow (1.4.10) | Works at 320 px wide and 200% text zoom. Never disable pinch-zoom in the viewport tag |
| Diff view | Added/removed lines marked with `+`/`−` and screen-reader text, not just green/red |

**Automated:** run axe on Home, Console sign-in, Console chat and the Proposal view in CI, and fail the build on serious/critical violations. **Manual:** one pass with VoiceOver (iPhone) and TalkBack (Android), and one keyboard-only pass on desktop. Automated tools catch only part of WCAG.

Consider a Spanish toggle later, since much of the Miami audience reads Spanish. Set `lang="es"` on Spanish content when it's added.

## Sources

- W3C, What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Deque, WCAG 2.2 updates (2.5.8 Target Size): https://dequeuniversity.com/resources/wcag-2.2
- Lighthouse v12 release notes (PWA category removed): https://github.com/GoogleChrome/lighthouse/releases
- Chrome, Lighthouse installable-manifest audit (deprecated; use DevTools): https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest
- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- Open-Meteo docs (error format): https://open-meteo.com/en/docs
- Claude streaming (ping/error/unknown events): https://platform.claude.com/docs/en/build-with-claude/streaming
- GitHub REST contents and trees: https://docs.github.com/en/rest/repos/contents · https://docs.github.com/en/rest/git/trees
