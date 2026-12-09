# Open-Meteo forecast endpoint: parameters, units, time zones

Source: https://open-meteo.com/en/docs (checked 2026-12-09)

## Endpoint

- Free tier: `GET https://api.open-meteo.com/v1/forecast`
- Commercial use needs an `apikey` parameter, and the server URL then takes the prefix `customer-`: `https://customer-api.open-meteo.com/v1/forecast?...&apikey=...`.

## Parameters

| Parameter | Default | Notes |
|---|---|---|
| `latitude`, `longitude` | required | WGS84. Comma-separate for several places. **Use negative longitudes in the Americas**, so Miami is `-80.1918` |
| `elevation` | 90 m DEM | Used for downscaling. `elevation=nan` turns downscaling off |
| `current` | — | Comma-separated variables for current conditions |
| `hourly` | — | Comma-separated hourly variables |
| `daily` | — | Daily aggregations. **Requires `timezone`** |
| `temperature_unit` | `celsius` | `fahrenheit` converts every temperature |
| `wind_speed_unit` | `kmh` | `ms`, `mph`, `kn` |
| `precipitation_unit` | `mm` | `inch` |
| `timeformat` | `iso8601` | `unixtime` = seconds since 1970-01-01 00:00 UTC |
| `timezone` | `GMT` | Any tz database name. `auto` picks the zone from the coordinates |
| `past_days` | 0 (0–92) | Adds past days |
| `forecast_days` | 7 (0–16) | Up to 16 days |
| `forecast_hours`, `past_hours`, `forecast_minutely_15`, `past_minutely_15` | — | Number of steps from now |
| `models` | `auto` | Pick specific weather models |
| `cell_selection` | `land` | `sea` or `nearest` |
| `apikey` | — | Commercial use only (see above) |

## Time zones: what this means for us

- With the default `GMT`, "today" and the `daily` arrays are in UTC, so Miami's evening falls into "tomorrow". **Always send `timezone=America/New_York`** (not `auto`, so the zone is explicit and testable).
- Daily variables fail without `timezone`.
- Times in the response (`current.time`, `daily.time`) are local times in that zone, with no offset in the string. Use `utc_offset_seconds` from the response if you need UTC.

## Our request

```
https://api.open-meteo.com/v1/forecast?latitude=25.7617&longitude=-80.1918
&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,is_day
&daily=temperature_2m_max,apparent_temperature_max,precipitation_probability_max,weather_code,uv_index_max
&timezone=America/New_York&temperature_unit=fahrenheit&precipitation_unit=inch&forecast_days=1
```

See `examples/01-build-request.mjs`.
