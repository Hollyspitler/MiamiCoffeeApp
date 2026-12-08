# 1. Use case and the weather-based drink pick

## The use case

**Miami Coffee Co.** is a specialty coffee shop in Miami. The customer app is a phone-first PWA that answers the four questions customers actually have:

1. **What do you serve?** The menu (espresso, Cuban coffee, cold brew, seasonal drinks, pastries), with prices and dietary tags.
2. **Are you open?** Hours, with a live "Open now / Closes at 6 pm" badge in shop time (`America/New_York`).
3. **Where are you?** Address, a map link, parking notes, and a tap-to-call button.
4. **What should I get today?** The **drink pick**: one iced or hot recommendation based on today's Miami weather, plus an alternative.

Goals: get customers through the door, make the shop feel local and alive, and let people install it to their home screen without an app store.

Out of scope for v1: online ordering, payments, accounts, loyalty. Leaving these out keeps the app static and cheap, and keeps customer data out of it.

### Why a weather pick fits Miami

- Weather does move beverage demand. An econometric study of six liquid refreshment beverages found that systematic temperature changes (trends, heat waves, cold waves) measurably shift demand (Keleş, Gómez-Acevedo & Shaikh, 2018).
- Iced coffee is now a year-round habit, not just a summer one. Starbucks reported cold drinks at about three-quarters of beverage sales in its U.S. company-owned stores, and a Maine chain (Aroma Joe's) reported 70% of its sales year-round coming from iced and frozen drinks.
- Hot coffee is still the most common way people drink coffee day to day. The NCA's 2022 report found 85% of past-day drinkers had hot coffee in January 2022, and noted that hot drinks stay most popular as age increases.

**What this means for the design:** weather should *nudge*, not dictate. In Miami, iced is the right default most of the year. A hot pick should show up on the cooler, rainy or stormy days when it feels right. Always show an alternative so nobody feels told off for their order.

### Why "feels-like" matters more than air temperature in Miami

Miami is humid. The National Weather Service describes the heat index as how hot it feels once humidity is counted, because humid air slows sweat evaporation. NWS bands: **Caution 80–90 °F**, **Extreme Caution 90–103 °F**, **Danger 103–124 °F**, **Extreme Danger ≥ 125 °F**. Open-Meteo's `apparent_temperature` ("feels like") includes humidity and wind, so the pick uses it instead of plain `temperature_2m`.

## The Open-Meteo request

Base URL: `https://api.open-meteo.com/v1/forecast`. Only `latitude` and `longitude` are required. Longitudes west of Greenwich are negative, so Miami's is negative.

```
https://api.open-meteo.com/v1/forecast
  ?latitude=25.7617&longitude=-80.1918
  &current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,is_day
  &daily=temperature_2m_max,apparent_temperature_max,precipitation_probability_max,weather_code,uv_index_max
  &timezone=America/New_York
  &temperature_unit=fahrenheit
  &precipitation_unit=inch
  &forecast_days=1
```

Notes from the docs:

- `current=` values come from 15-minute model data.
- Daily variables **require** `timezone`. Use `America/New_York` so "today" matches the shop's day.
- On a bad request the API returns HTTP 400 with `{"error": true, "reason": "..."}`.
- Response shape: `current` holds a `time`, an `interval` and one field per variable. `daily` holds parallel arrays keyed by `time`. `*_units` objects give the units.

WMO `weather_code` groups used by the rules:

| Codes | Meaning |
|---|---|
| 0–3 | Clear → overcast |
| 45, 48 | Fog |
| 51–57 | Drizzle (incl. freezing) |
| 61–67, 80–82 | Rain / rain showers |
| 95–99 | Thunderstorm (with or without hail) |

### Licence and limits (owner decision)

- Open-Meteo's terms list "commercial products or promotional activities" as commercial use, and the free tier doesn't allow commercial use. A shop's customer app that promotes the shop most likely counts as commercial. **Plan for a paid Open-Meteo plan**: commercial requests use an `apikey` parameter and a `customer-` prefixed server URL. Keep the key in a Netlify environment variable and call it from a Function.
- Free-tier limits: under 10,000 calls a day, 5,000 an hour, 600 a minute, and 300,000 a month. Data is CC BY 4.0, so show a "Weather data by Open-Meteo.com" credit in the app.
- The suggested directory (mcp-api.netlify.app, the "Vibe Coding API Directory") had no readable Open-Meteo entry when checked on 2026-12-08. The details above come from Open-Meteo's own docs and terms.

### Call it from a Function, cache it

The browser should call our own `/api/weather` Function, not Open-Meteo directly. That way:

- a commercial API key stays secret,
- one cached response serves every customer (set `Cache-Control: public, max-age=900` for 15 minutes, matching the 15-minute model interval). That keeps us far below any rate limit,
- we can return the **computed pick**, so the rules live in one place and can be unit-tested.

## Rules: weather → drink pick

The rules are a pure function `pickDrink(weather, now) → { style: "iced" | "hot", drink, alt, reason }`. Every threshold is a named constant so an agent or the owner can tune it.

Inputs: `feels = current.apparent_temperature` (°F), `code = current.weather_code`, `rainChance = daily.precipitation_probability_max` (%), `hour` = local hour in the shop's time zone.

Evaluate in order. The first match wins:

| # | Condition | Style | Example pick | Why |
|---|---|---|---|---|
| 1 | `feels ≥ 90` (NWS Extreme Caution) | iced | Cold brew or a coconut iced latte. Add "stay hydrated" copy | Heat-stress territory. Lead with refreshment |
| 2 | `code` is thunderstorm (95–99) **and** `feels < 85` | hot | Cortadito or café con leche | Stormy, "stay in" weather. Comfort drink |
| 3 | `feels < 68` (a Miami "cold front" day) | hot | Café con leche or a hot cappuccino | Rare cool day, and the pick should feel special |
| 4 | Rain now (51–67, 80–82) or `rainChance ≥ 60`, **and** `feels < 80` | hot | Cortadito | Gray, rainy and below "Caution" heat |
| 5 | `feels ≥ 80` (NWS Caution and up) | iced | Iced café con leche or Cuban cold brew | Typical Miami day |
| 6 | `hour < 10` and `feels < 78` | hot | Cafecito | Mild morning. Hot espresso is the classic |
| 7 | Otherwise | iced | Iced latte | Miami default |

Always return an `alt` in the other style ("Prefer hot? Try a cortadito"). Show the `reason` in plain words: "It feels like 91° in Miami — cold brew it is."

**Failure behaviour:** if the weather call fails or times out (set a 3-second timeout), return the default pick (iced latte) with `reason: "Today's pick"` and no weather claim. Never show stale or invented weather.

**Tuning later:** the first rule set is a guess. Once the shop has sales data, an analyst agent can compare iced/hot sales against the stored daily weather and adjust the thresholds.

Drink names are placeholders until the real menu is in `menu.json`. The rules should pick from menu items tagged `iced` or `hot`, not from hard-coded names.

## Sources

- Open-Meteo Forecast API docs: https://open-meteo.com/en/docs
- Open-Meteo terms (licence, limits): https://open-meteo.com/en/terms
- NWS heat index: https://www.weather.gov/ama/heatindex
- Keleş, Gómez-Acevedo & Shaikh (2018), *The impact of systematic changes in weather on the supply and demand of beverages*, Int. J. Production Economics 195: https://ideas.repec.org/a/eee/proeco/v195y2018icp186-197.html
- Quartz on Starbucks cold-drink share: https://qz.com/every-season-is-now-iced-coffee-season-1849596670
- Portland Press Herald on year-round iced coffee (Dunkin', Aroma Joe's): https://www.pressherald.com/?p=6918677
- Sun Journal citing NCA National Coffee Data Trends 2022: https://new.sunjournal.com/?p=10651403
- Vibe Coding API Directory (checked; no Open-Meteo entry readable): https://mcp-api.netlify.app/
