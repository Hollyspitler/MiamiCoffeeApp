// GET /api/weather → { tempF, shortForecast, isDaytime, observedFor, source } for Miami, from the free US National
// Weather Service API (https://api.weather.gov). No key, no cost. Why a Function and not the browser: the site's CSP
// stays "connect-src 'self'", NWS asks every client to send a User-Agent that identifies the app (browsers can't set
// that header), and one cached upstream call serves every visitor (NWS asks for modest request rates).
// Failure is normal: any upstream problem returns 503 and the Home page simply hides the weather widget.
// Optional env var NWS_USER_AGENT: "MiamiCoffeeCo-menu/1.0 (contact: you@example.com)". It is not a secret.
import { json, error, methodNotAllowed, handle } from "./_lib/http.mjs";

const POINT = "25.7743,-80.1937"; // downtown Miami; fixed on purpose: the function never takes a location from the caller
const API = "https://api.weather.gov/";
const TTL_MS = 10 * 60 * 1000;       // fresh for 10 minutes
const STALE_MS = 3 * 60 * 60 * 1000; // serve the last good reading for up to 3 hours if NWS is down
const TIMEOUT_MS = 6000;

let fetchImpl = (...a) => fetch(...a);
export const setWeatherFetch = (f) => { fetchImpl = f; };
let cache = null, hourlyUrl = null;
export const resetWeatherCache = () => { cache = null; hourlyUrl = null; };

const userAgent = () => process.env.NWS_USER_AGENT?.trim() || "MiamiCoffeeCo-menu/1.0 (school project; set NWS_USER_AGENT with a contact address)";

async function nws(url) {
  if (!url.startsWith(API)) throw new Error("unexpected upstream URL"); // only ever follow api.weather.gov links
  const res = await fetchImpl(url, { headers: { "User-Agent": userAgent(), Accept: "application/geo+json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`nws status ${res.status}`);
  return res.json();
}

// Keep only what the page needs, with sanity limits, so odd upstream data can't reach the page.
export function reading(period) {
  if (typeof period?.temperature !== "number") return null;
  let t = period.temperature;
  if (!Number.isFinite(t)) return null;
  if (String(period.temperatureUnit).toUpperCase() === "C") t = t * 9 / 5 + 32;
  t = Math.round(t);
  if (t < -20 || t > 130) return null;
  const forecast = String(period.shortForecast ?? "").replace(/[^\p{L}\p{N} ,.'&/-]/gu, "").slice(0, 60);
  return { tempF: t, shortForecast: forecast, isDaytime: period.isDaytime !== false, observedFor: typeof period.startTime === "string" ? period.startTime.slice(0, 25) : null, source: "api.weather.gov" };
}

async function fresh() {
  if (!hourlyUrl) hourlyUrl = (await nws(`${API}points/${POINT}`))?.properties?.forecastHourly;
  if (typeof hourlyUrl !== "string") { hourlyUrl = null; throw new Error("no forecastHourly"); }
  const r = reading((await nws(hourlyUrl))?.properties?.periods?.[0]);
  if (!r) throw new Error("no usable period");
  return r;
}

export default handle("weather", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return json(cache.value, { cache: "public, max-age=300", headers: { "Netlify-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" } });
  try {
    const value = await fresh();
    cache = { at: now, value };
    return json(value, { cache: "public, max-age=300", headers: { "Netlify-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" } });
  } catch (e) {
    console.error(`[weather] upstream failed: ${String(e?.message ?? e).slice(0, 80)}`);
    hourlyUrl = null; // look the grid up again next time
    if (cache && now - cache.at < STALE_MS) return json({ ...cache.value, stale: true }, { cache: "no-store" });
    return error(503, "Weather is not available right now.");
  }
});

export const config = { path: "/api/weather", method: "GET" };
