// Example 1: build the Open-Meteo request for the shop.
// Run: node knowledge/open-meteo-integration/examples/01-build-request.mjs
// Facts used: knowledge/open-meteo-integration/docs/forecast-endpoint.md
import assert from "node:assert/strict";

export function buildForecastUrl({ lat = 25.7617, lon = -80.1918, apiKey } = {}) {
  // Commercial use: "customer-" host prefix + apikey parameter.
  const host = apiKey ? "https://customer-api.open-meteo.com" : "https://api.open-meteo.com";
  const url = new URL("/v1/forecast", host);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon), // negative in the Americas
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,is_day",
    daily: "temperature_2m_max,apparent_temperature_max,precipitation_probability_max,weather_code,uv_index_max",
    timezone: "America/New_York", // required because we ask for daily variables
    temperature_unit: "fahrenheit",
    precipitation_unit: "inch",
    forecast_days: "1",
    ...(apiKey ? { apikey: apiKey } : {}),
  }).toString();
  return url;
}

const free = buildForecastUrl();
assert.equal(free.host, "api.open-meteo.com");
assert.equal(free.searchParams.get("longitude"), "-80.1918");
assert.equal(free.searchParams.get("timezone"), "America/New_York");
assert.ok(!free.searchParams.has("apikey"));

const paid = buildForecastUrl({ apiKey: "test-key" });
assert.equal(paid.host, "customer-api.open-meteo.com");
assert.equal(paid.searchParams.get("apikey"), "test-key");

console.log(free.toString());
console.log("OK: free and commercial URLs built correctly");
