# Weather data: Open-Meteo and the National Weather Service

Sources:
- Open-Meteo terms: https://open-meteo.com/en/terms — Checked 2026-12-10 from this session: the official site could not be opened (network allowlist); facts below come from a web-search summary of that page. **Recheck the link before relying on a number.** Summary seen: "You may only use the free API services for non-commercial purposes"; "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute"; data under CC BY 4.0 (attribution required). Paid plans (Standard, Professional, Enterprise) exist for commercial use: https://open-meteo.com/en/pricing (prices not checked).
- Open-Meteo forecast API docs: https://open-meteo.com/en/docs — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**
- National Weather Service API: https://www.weather.gov/documentation/services-web-api — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**

## Consequence for us
A café is a commercial user. Before go-live the owner picks: an Open-Meteo subscription, or the NWS API (US government, no key). This is part of ADR 0012 (D12, proposed).
