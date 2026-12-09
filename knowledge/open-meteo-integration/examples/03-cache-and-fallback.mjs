// Example 3: the /api/weather handler with a timeout, error fallback and cache headers.
// Run: node knowledge/open-meteo-integration/examples/03-cache-and-fallback.mjs
// fetch is replaced by fakes so this runs offline. In the real Function it is the global fetch.
import assert from "node:assert/strict";

export function makeWeatherHandler({ fetchImpl = fetch, timeoutMs = 3000, pick }) {
  return async function handler() {
    try {
      const res = await fetchImpl("https://api.open-meteo.com/v1/forecast?...", {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(`open-meteo ${res.status}: ${body.reason ?? "unknown"}`);
      }
      const w = await res.json();
      return Response.json({ weather: w.current, pick: pick(w) },
        { headers: { "Cache-Control": "public, max-age=900" } });
    } catch (err) {
      console.log("  fallback because:", err.name === "TimeoutError" ? "timeout" : err.message);
      return Response.json({ weather: null, pick: pick(null) },
        { headers: { "Cache-Control": "public, max-age=60" } });
    }
  };
}

const pick = (w) => (w ? { style: "iced", reason: "It feels like 86°" } : { style: "iced", reason: "Today's pick" });

// 1. Good response → 15-minute cache.
const ok = makeWeatherHandler({ pick, fetchImpl: async () =>
  Response.json({ current: { apparent_temperature: 86, weather_code: 2 } }) });
let r = await ok();
assert.equal(r.status, 200);
assert.equal(r.headers.get("Cache-Control"), "public, max-age=900");
assert.equal((await r.json()).weather.apparent_temperature, 86);

// 2. Open-Meteo 400 error body → still 200 to the customer, short cache, no weather claim.
const bad = makeWeatherHandler({ pick, fetchImpl: async () =>
  Response.json({ error: true, reason: "Cannot initialize WeatherVariable from invalid String value" }, { status: 400 }) });
r = await bad();
assert.equal(r.status, 200);
assert.equal(r.headers.get("Cache-Control"), "public, max-age=60");
assert.deepEqual(await r.json(), { weather: null, pick: { style: "iced", reason: "Today's pick" } });

// 3. Slow API → abort after the timeout (50 ms here instead of 3 s).
// The fake "server" answers after 10 s unless aborted. (Node's AbortSignal.timeout timer
// doesn't keep the process alive on its own, so the fake holds a normal timer.)
const slow = makeWeatherHandler({ pick, timeoutMs: 50, fetchImpl: (url, { signal }) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(Response.json({ current: {} })), 10_000);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); });
  }) });
r = await slow();
assert.equal((await r.json()).weather, null);

console.log("OK: success, 400 error and timeout all return a pick with the right cache header");
