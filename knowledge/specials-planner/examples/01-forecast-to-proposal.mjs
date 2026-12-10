// Run from the repo root: node knowledge/specials-planner/examples/01-forecast-to-proposal.mjs
// Builds the Open-Meteo request for Miami and turns a SAMPLE response (no network) into suggestions.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export function forecastUrl({ lat = 25.7617, lon = -80.1918 } = {}) {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({ latitude: lat, longitude: lon, daily: "temperature_2m_max,precipitation_probability_max",
    timezone: "America/New_York", temperature_unit: "fahrenheit", forecast_days: "2" }).toString();
  return u.toString();
}
export function suggest(menu, daily) {
  const hot = daily.temperature_2m_max[1] >= 88, wet = daily.precipitation_probability_max[1] >= 60;
  const pick = (cat) => menu.items.filter((i) => i.categoryId === cat && i.availability.status === "available").map((i) => i.id);
  if (hot) return { reason: `Tomorrow ${daily.temperature_2m_max[1]}°F`, items: [...pick("cold"), ...pick("frozen")].slice(0, 3) };
  if (wet) return { reason: `Rain chance ${daily.precipitation_probability_max[1]}%`, items: pick("espresso").slice(0, 3) };
  return { reason: "Mild day", items: [] };
}
const menu = JSON.parse(readFileSync(new URL("../../../data/menu.json", import.meta.url), "utf8"));
const sample = { daily: { time: ["2026-12-10", "2026-12-11"], temperature_2m_max: [84, 91], precipitation_probability_max: [10, 20] } };
assert.match(forecastUrl(), /latitude=25.7617&longitude=-80.1918/);
const s = suggest(menu, sample.daily);
assert.ok(s.items.includes("cold-brew"));
console.log(`OK: ${s.reason} → suggest ${s.items.join(", ")} (a proposal for the owner, not a live change)`);
