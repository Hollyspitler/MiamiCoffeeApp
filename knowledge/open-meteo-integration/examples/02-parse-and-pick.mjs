// Example 2: read an Open-Meteo response and turn it into today's drink pick.
// Run: node knowledge/open-meteo-integration/examples/02-parse-and-pick.mjs
// Rules: docs/01-use-case-and-drink-pick.md and the drink-pick-rules skill.
// The response below has the documented shape (knowledge/.../docs/response-errors-and-caching.md).
import assert from "node:assert/strict";

const sample = {
  latitude: 25.76, longitude: -80.2, utc_offset_seconds: -18000,
  timezone: "America/New_York", timezone_abbreviation: "EST",
  current_units: { temperature_2m: "°F", apparent_temperature: "°F", weather_code: "wmo code" },
  current: { time: "2026-12-09T14:00", interval: 900, temperature_2m: 81.2,
             apparent_temperature: 86.4, relative_humidity_2m: 72, precipitation: 0,
             weather_code: 2, is_day: 1 },
  daily: { time: ["2026-12-09"], temperature_2m_max: [83.1], apparent_temperature_max: [89.0],
           precipitation_probability_max: [20], weather_code: [3], uv_index_max: [6.1] },
};

const HOT_PICK = 90, COLD_FRONT = 68, STORM_HOT_MAX = 85, RAIN_HOT_MAX = 80, CAUTION = 80;
const MORNING_HOUR = 10, MORNING_HOT_MAX = 78, RAIN_CHANCE = 60;
const isStorm = (c) => c >= 95 && c <= 99;
const isRain = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);

export function pickDrink(w, now = new Date()) {
  const fallback = { style: "iced", drink: "Iced latte", alt: "Cortadito", reason: "Today's pick" };
  const feels = w?.current?.apparent_temperature;
  if (!Number.isFinite(feels)) return fallback;
  const code = w.current.weather_code;
  const rainChance = w.daily?.precipitation_probability_max?.[0] ?? 0;
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23",
    timeZone: "America/New_York" }).format(now));
  const f = Math.round(feels);
  const iced = (drink, reason) => ({ style: "iced", drink, alt: "Cortadito", reason });
  const hot = (drink, reason) => ({ style: "hot", drink, alt: "Iced latte", reason });
  if (feels >= HOT_PICK) return iced("Cold brew", `It feels like ${f}° in Miami — cold brew it is. Stay hydrated!`);
  if (isStorm(code) && feels < STORM_HOT_MAX) return hot("Cortadito", "Stormy out — a warm cortadito, por favor.");
  if (feels < COLD_FRONT) return hot("Café con leche", `A cool ${f}° in Miami? Café con leche weather.`);
  if ((isRain(code) || rainChance >= RAIN_CHANCE) && feels < RAIN_HOT_MAX) return hot("Cortadito", "Rainy day — something warm.");
  if (feels >= CAUTION) return iced("Iced café con leche", `It feels like ${f}° — keep it iced.`);
  if (hour < MORNING_HOUR && feels < MORNING_HOT_MAX) return hot("Cafecito", "Mild morning — classic cafecito.");
  return iced("Iced latte", `A pleasant ${f}° — iced latte time.`);
}

// 2 pm Miami (19:00 UTC in December) with feels-like 86 → rule 5 (iced).
const afternoon = new Date("2026-12-09T19:00:00Z");
const pick = pickDrink(sample, afternoon);
assert.equal(pick.style, "iced");
console.log(pick);

// Table of cases: [feels, code, rainChance, utcTime, expectedStyle]
const cases = [
  [94, 1, 0, "2026-12-09T19:00:00Z", "iced"], // 1 extreme heat
  [82, 95, 0, "2026-12-09T19:00:00Z", "hot"], // 2 storm, warm-ish
  [92, 95, 0, "2026-12-09T19:00:00Z", "iced"], // 1 beats 2
  [62, 0, 0, "2026-12-09T19:00:00Z", "hot"], // 3 cold front
  [76, 63, 0, "2026-12-09T19:00:00Z", "hot"], // 4 rain and mild
  [86, 80, 0, "2026-12-09T19:00:00Z", "iced"], // rain but hot → 5
  [75, 1, 0, "2026-12-09T13:00:00Z", "hot"], // 6 mild 8 am Miami
  [75, 1, 0, "2026-12-09T20:00:00Z", "iced"], // 7 mild 3 pm
  [80, 1, 0, "2026-12-09T19:00:00Z", "iced"], // boundary: 80 is Caution → iced
  [68, 1, 0, "2026-12-09T19:00:00Z", "iced"], // boundary: 68 is not < 68
];
for (const [feels, code, chance, t, want] of cases) {
  const w = { current: { apparent_temperature: feels, weather_code: code },
              daily: { precipitation_probability_max: [chance] } };
  assert.equal(pickDrink(w, new Date(t)).style, want, `feels ${feels}, code ${code}, ${t}`);
}
assert.equal(pickDrink(null).reason, "Today's pick"); // API down → no weather claim
console.log(`OK: ${cases.length + 2} drink-pick checks passed`);
