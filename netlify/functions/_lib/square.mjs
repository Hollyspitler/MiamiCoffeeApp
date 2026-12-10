// Read-only Square Catalog client (ADR 0014). Never calls a Square write endpoint. The token comes from SQUARE_ACCESS_TOKEN
// (Netlify env var). Sandbox by default; SQUARE_ENV=production switches the host. Parts of the API shape are UNVERIFIED (ADR 0014).
import { HttpError } from "./http.mjs";

let fetchImpl = (...a) => globalThis.fetch(...a);
export const setSquareFetch = (f) => { fetchImpl = f; };
export const SQUARE_VERSION = process.env.SQUARE_VERSION || "2025-01-23"; // pin; unverified, change in the Netlify env var if Square rejects it
const host = () => (process.env.SQUARE_ENV === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com");

export async function listCatalog({ maxPages = 5 } = {}) {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new HttpError(503, "Square isn't connected yet: set SQUARE_ACCESS_TOKEN in Netlify (use a sandbox token first).");
  const objects = [];
  let cursor = null;
  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`${host()}/v2/catalog/list`);
    url.searchParams.set("types", "ITEM,CATEGORY");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetchImpl(url, { method: "GET", headers: { Authorization: `Bearer ${token}`, "Square-Version": SQUARE_VERSION, Accept: "application/json" } });
    if (res.status === 401 || res.status === 403) throw new HttpError(502, "Square refused the token. Check SQUARE_ACCESS_TOKEN and its scope (read items).");
    if (!res.ok) throw new HttpError(502, `Square answered ${res.status}.`);
    const body = await res.json();
    objects.push(...(Array.isArray(body.objects) ? body.objects : []));
    cursor = body.cursor ?? null;
    if (!cursor) break;
  }
  return { objects };
}
