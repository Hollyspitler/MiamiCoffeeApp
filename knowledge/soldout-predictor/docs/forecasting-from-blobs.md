# Forecasting from "sold out today"

Sources:
- Netlify Blobs: https://docs.netlify.com/build/data-and-storage/netlify-blobs/ — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**
- Project: `docs/03-architecture.md` ("sold out today" with Netlify Blobs) and `netlify/functions/availability.mjs`.

## Notes
- Today the store holds the current shop day; history needs one key per day (a reviewed code change, not a console action).
- Small numbers: show counts ("3 of 4 Saturdays"), not percentages alone; need ≥ 4 same-weekday observations.
