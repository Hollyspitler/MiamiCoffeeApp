---
name: open-meteo-api
description: "Build, cache and test the Open-Meteo forecast call behind /api/weather for Miami (current + daily variables, America/New_York, \u00b0F), handle errors and timeouts, follow the licence and quotas, and credit the data. Use for any weather data question or change."
---

# Open-Meteo API

Source: `docs/01-use-case-and-drink-pick.md`. Recheck open-meteo.com/en/docs and /en/terms when changing it.

## Request

`GET https://api.open-meteo.com/v1/forecast` with:

- `latitude=25.7617&longitude=-80.1918` (replace with the shop's exact address when confirmed)
- `current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,is_day`
- `daily=temperature_2m_max,apparent_temperature_max,precipitation_probability_max,weather_code,uv_index_max`
- `timezone=America/New_York` (**required** for daily), `temperature_unit=fahrenheit`, `precipitation_unit=inch`, `forecast_days=1`

Commercial plan (owner decision still open): `customer-api.open-meteo.com` with `&apikey=` from `OPEN_METEO_API_KEY`.

## Handling

- Call **only from the Function**, never from the browser.
- `AbortSignal.timeout(3000)`. On error, HTTP 400 `{error:true, reason}`, or timeout → return the default pick with no weather claim.
- Cache the Function response `public, max-age=900` (current data is 15-minute), and `max-age=60` on fallback.
- Validate numbers are finite before using them.

## Licence and credit

- Free tier = non-commercial only. A shop's promotional app is most likely commercial. Don't launch publicly on the free tier without an owner decision.
- Data is CC BY 4.0. Show "Weather data by Open-Meteo.com" with a link.

## WMO codes used

0–3 clear→overcast · 45/48 fog · 51–57 drizzle · 61–67, 80–82 rain · 95–99 thunderstorm.
