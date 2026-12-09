# Response shape, errors, data freshness and caching

Source: https://open-meteo.com/en/docs ("API Response", "Errors", "Weather models", checked 2026-12-09). The caching rules at the end are **our** design (docs/01, docs/03), built on those facts.

## Response fields

| Field | Meaning |
|---|---|
| `latitude`, `longitude` | Centre of the grid cell used. Can be a few km from the point you asked for |
| `elevation` | From the 90 m DEM, used for downscaling |
| `generationtime_ms` | Time the server took to generate the forecast |
| `utc_offset_seconds` | UTC offset of the requested `timezone`, fixed for the whole response |
| `timezone`, `timezone_abbreviation` | e.g. `America/New_York`, `EST` |
| `current_units`, `current` | `current` holds `time`, `interval` (seconds) and one value per variable |
| `daily_units`, `daily` | `daily.time` array (ISO 8601 dates) plus one array per daily variable, same length |

## Errors

A bad request returns **HTTP 400** with a JSON body:

```json
{"error": true, "reason": "Cannot initialize WeatherVariable from invalid String value tempeture_2m for key hourly"}
```

Always check `res.ok` before reading the body as weather. On a 400, log `reason` (it contains no secrets) and fall back.

## How fresh is the data?

- "Current conditions are based on 15-minutely weather model data."
- Open-Meteo stitches each new model run onto the previous one. Model update intervals range from hourly (e.g. NOAA GFS/RRFS) to every 6–12 hours depending on the model.

## Caching rules we apply (our design)

| Case | Function response header | Why |
|---|---|---|
| Good data | `Cache-Control: public, max-age=900` | Current data moves in 15-minute steps, so caching 15 min at Netlify's CDN costs no accuracy and means one upstream call per 15 min for every customer |
| Fallback (error or timeout) | `Cache-Control: public, max-age=60` | Retry soon, but don't hammer a failing API |

- Set a **3 s timeout** (`AbortSignal.timeout(3000)`) so a slow API never stalls the page.
- Never call Open-Meteo from the browser. The Function hides a commercial key and centralizes caching.
- Free-tier limits (open-meteo.com/en/terms): fewer than 10,000 calls/day, 5,000/hour, 600/minute, 300,000/month, and **non-commercial use only**. With 15-minute caching we make about 96 calls a day.

See `examples/03-cache-and-fallback.mjs`.
