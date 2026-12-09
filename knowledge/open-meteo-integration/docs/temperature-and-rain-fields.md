# Temperature, rain and weather-code fields

Source: https://open-meteo.com/en/docs (variable tables and "WMO Weather interpretation codes", checked 2026-12-09)

## Variables we use

| Variable | Meaning (Open-Meteo) | Kind | Unit with our params |
|---|---|---|---|
| `temperature_2m` | Air temperature 2 m above ground | instant | °F |
| `apparent_temperature` | Perceived "feels like" temperature, combining wind chill, humidity and solar radiation | instant | °F |
| `relative_humidity_2m` | Relative humidity 2 m above ground | instant | % |
| `precipitation` | Total precipitation (rain, showers, snow), **sum of the preceding hour** | preceding hour | inch |
| `rain` | Rain from large-scale systems, preceding hour | preceding hour | inch |
| `showers` | Convective precipitation, preceding hour | preceding hour | inch |
| `precipitation_probability` | Chance of > 0.1 mm in the preceding hour, from ensemble models (~0.25°, 30 members) | hourly | % |
| `weather_code` | WMO code (table below). Instant for cloud and fog, preceding hour for precipitation | mixed | code |
| `is_day` | 1 in daylight, 0 at night | instant | — |
| `uv_index_max` (daily) | Daily maximum UV index | daily | index |

Daily variants we request: `temperature_2m_max`, `apparent_temperature_max`, `precipitation_probability_max`, `weather_code` (the day's most severe), `uv_index_max`.

**Why we use `apparent_temperature`:** in humid Miami, "feels like" tracks comfort (and iced-drink demand) better than air temperature.

## WMO weather codes

| Code | Description |
|---|---|
| 0 | Clear sky |
| 1, 2, 3 | Mainly clear, partly cloudy, overcast |
| 45, 48 | Fog, depositing rime fog |
| 51, 53, 55 | Drizzle: light, moderate, dense |
| 56, 57 | Freezing drizzle: light, dense |
| 61, 63, 65 | Rain: slight, moderate, heavy |
| 66, 67 | Freezing rain: light, heavy |
| 71, 73, 75 | Snowfall: slight, moderate, heavy |
| 77 | Snow grains |
| 80, 81, 82 | Rain showers: slight, moderate, violent |
| 85, 86 | Snow showers: slight, heavy |
| 95 | Thunderstorm (slight or moderate) |
| 96, 99 | Thunderstorm with slight / heavy hail (only models with explicit hail forecasts, e.g. DWD ICON, UKMO) |
| 97 | Heavy thunderstorm |

The docs note that models without hail forecasts report 95 and 97 instead of 96 and 99, so our "thunderstorm" check covers **95–99**.

## Groups used by `pickDrink`

- Rain now: 51–67 and 80–82
- Thunderstorm: 95–99
- Snow codes (71–77, 85–86) won't happen in Miami. Treat them as "cold" if they ever appear.
