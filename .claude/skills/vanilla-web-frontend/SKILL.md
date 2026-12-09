---
name: vanilla-web-frontend
description: "Build the Miami Coffee Co. customer and console pages with semantic HTML, modern CSS and ES modules, no framework and no build step for the front end, small enough for agents to edit safely. Use for any page, component, layout or client-side script."
---

# Plain-web front end

## Structure

- `public/index.html`: landmarks `header`, `nav`, `main` (sections `#pick`, `#menu`, `#visit`), `footer`. One `<h1>`, `<html lang="en">`.
- `public/styles.css`: design tokens as CSS custom properties at the top (see `design-tokens`), then layout, then components. Mobile-first, `min-width` media queries.
- `public/app.js`: an ES module. `fetch('/api/weather')`, `fetch('/menu.json')`, `fetch('/hours.json')`, then render.
- The console has its own `public/console/` files, never shared with customer pages.

## Rules

- **No inline scripts or `on*` attributes.** The CSP blocks them.
- Render data with `textContent` or `createElement`, **never `innerHTML` with data** (menu, weather or agent text).
- Progressive enhancement: hours and menu are readable even if JS or the weather call fails.
- No framework, bundler or npm dependency in the browser without an ADR.
- Use `Intl.DateTimeFormat` with `timeZone: "America/New_York"` for hours and the open-now badge.
- Images: width/height set, `loading="lazy"` below the fold, `alt` text (or `alt=""` if decorative).
- Keep files small and readable. Agents and the owner edit them.
