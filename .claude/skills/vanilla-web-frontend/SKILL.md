---
name: vanilla-web-frontend
description: "Build the Miami Coffee Shop Menu customer and console pages with semantic HTML, modern CSS and ES modules, no framework and no front-end build step, small enough for agents to edit safely. Use for any page, item card, filter UI, layout or client-side script."
---

# Plain-web front end

## Structure

- `public/index.html`: landmarks `header`, `nav` (tab bar), `main`, `footer`. One `<h1>`. `<html lang>` follows the language switch.
- `public/styles.css`: design tokens at the top (`design-tokens`), then layout, then components. Mobile-first, `min-width` queries.
- `public/app.js`: an ES module. `fetch('/data/menu.json')` and `fetch('/api/availability')`, merge, then render.
- The console lives in `public/console/` with its own files, never shared with customer pages.

## Item card (doc 05)

`<article>` with an `<h3>` name, the photo (Image CDN `srcset`, `width`/`height`, EN/ES alt), sizes as a small table or `<dl>` (size · price · calories · caffeine), "Contains: …" and "May contain: …" as text, diet tags as words, "Sold out today" as text. The whole card is not one giant link.

## Rules

- **No inline scripts or `on*` attributes.** The CSP blocks them.
- Render data with `textContent` or `createElement`, **never `innerHTML` with data** (menu text, agent replies).
- Progressive enhancement: the menu is readable if `/api/availability` fails (show the JSON default, "Availability may be out of date").
- Prices with `price-and-tax-display`, calories with `fda-calorie-format`, allergens with `allergen-and-cross-contact`.
- Shop-local dates with `Intl.DateTimeFormat(…, { timeZone: "America/New_York" })` (seasonal windows, the sold-out day key).
- No framework, bundler or browser npm dependency without an ADR.
- Keep files small and readable.
