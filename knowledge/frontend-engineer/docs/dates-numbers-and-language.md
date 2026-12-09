# Shop date, prices and language with `Intl`

Sources (checked 2026-12-09):
- MDN, `Intl.DateTimeFormat()` constructor: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat
- MDN, `Intl.NumberFormat`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
- MDN, `lang` global attribute: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang

## Shop time, not phone time

- `timeZone` takes any IANA name such as `"America/New_York"`. The default is the runtime's zone, i.e. the visitor's phone. "Sold out today" is keyed by the **shop's** date, so a tourist's phone in Madrid (already tomorrow) must still read today's Miami key: **always pass `timeZone: "America/New_York"`**.
- Component options: `weekday` (`long`/`short`/`narrow`), `hour`, `minute` (`numeric`/`2-digit`). You can't mix them with `dateStyle`/`timeStyle`.
- `formatToParts()` returns `{type, value}` pieces, the reliable way to read the shop-local year, month and day for the `YYYY-MM-DD` availability key (`en-CA` also formats as `YYYY-MM-DD`, but parts are explicit).

## Prices

`new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(2.5)` → `"$2.50"`. Use the same currency with the Spanish locale (`es-US`) so prices always show in dollars.

`currency` is required with `style: "currency"` (no default, otherwise a `TypeError`). `currencyDisplay` can be `"symbol"` (default), `"narrowSymbol"` ("$100" rather than "US$100"), `"code"` or `"name"`. Some locales show "US$" with the default, so pin `"narrowSymbol"` if tests ever show it.

## Language

- MDN: `lang` exists mainly so assistive tech like screen readers use the right pronunciation. An element without it inherits from its ancestors, and without any it's "unknown". WCAG 3.1.1 requires the page language, and 3.1.2 requires the language of parts in another language.
- `<html lang="en">`, and mark Spanish blocks `lang="es"` so screen readers switch pronunciation.
- When the user switches the whole UI to Spanish, set `document.documentElement.lang = "es"`.

See `examples/01-sold-out-today.mjs` and `examples/03-prices-and-lang.mjs`.
