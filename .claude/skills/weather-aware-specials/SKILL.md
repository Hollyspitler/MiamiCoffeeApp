---
name: weather-aware-specials
description: "Weather-aware specials. Use when planning daily or weekly specials from the Miami forecast (Open-Meteo as the owner asked, or the US National Weather Service API): fetch from a Function or locally, turn the forecast into suggested specials, and hand them on as owner-approved menu proposals, never live changes."
---

# Weather-aware specials

## Data source (owner decision D12, proposed)

- **Open-Meteo** (owner's choice): free API is for **non-commercial use only**, fewer than 10,000 calls/day, data CC BY 4.0 with attribution (`knowledge/specials-planner/docs/open-meteo-and-nws.md`). A café is commercial: the owner must buy an API subscription or pick the alternative.
- **Alternative:** US National Weather Service API (`api.weather.gov`), US-government data, no key. Not checked in this session.
- Call it **server-side or from Claude Code only**, at most a few times a day (cache the result). Never from the customer's browser (CSP `connect-src 'self'`).

## From forecast to proposal

1. Read tomorrow's max temperature, rain chance and UV for Miami (25.7617, -80.1918), `timezone=America/New_York`.
2. Map to existing items first (hot day → cold brew, frozen drinks, refreshers; rainy → café con leche). New items go through `menu-data-nutrition`.
3. Output a **proposal** (`update_item` tags / `availability.seasonal`) for `proposal-review`. The owner approves; nothing changes on its own.
4. Customer copy never claims health benefits ("hydrating", "cooling").
