// Class demo poll (ADR 0017). Anonymous, one vote per device, counts in Netlify Blobs (store "poll").
//   GET  /api/poll                       → { options, counts, total, round }
//   POST /api/poll { option, voter }     → records one vote. voter = random 32-hex id made in the visitor's browser.
//   POST /api/poll { reset: true, code } → clears the votes. Needs a signed-in super_admin OR the presenter code
//                                          (Netlify env var POLL_PRESENTER_CODE; never in the repo).
// Only the known options are accepted, the body is tiny, and every caller is rate limited (hashed bucket, no address kept).
import { createHash } from "node:crypto";
import { store } from "./_lib/stores.mjs";
import { json, error, methodNotAllowed, readJson, handle, sameOrigin } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { hit, bucketOf, safeEqual } from "./_lib/limits.mjs";

export const POLL_OPTIONS = ["miami-iced-latte", "mamey-batido", "guava-lemonade", "iced-colada"];
const MAX_VOTES = 2000;

async function tally() {
  const s = store("poll");
  const { blobs } = await s.list({ prefix: "vote/" });
  const counts = Object.fromEntries(POLL_OPTIONS.map((o) => [o, 0]));
  for (const b of blobs) { const v = await s.get(b.key, { type: "json" }); if (v && v.option in counts) counts[v.option]++; }
  const round = (await s.get("round", { type: "json" })) ?? 1;
  return { options: POLL_OPTIONS, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), round };
}

export default handle("poll", async (req) => {
  const bucket = bucketOf(req);
  if (req.method === "GET") {
    if (!hit(`poll-get:${bucket}`, { limit: 120, windowMs: 60_000 })) return error(429, "Too many requests.");
    return json(await tally());
  }
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  if (!sameOrigin(req)) return error(403, "cross-origin request refused");
  const body = await readJson(req, 512);
  const s = store("poll");

  if (body.reset === true) {
    if (!hit(`poll-reset:${bucket}`, { limit: 5, windowMs: 60_000 })) return error(429, "Too many attempts. Wait a minute.");
    let allowed = false;
    if (req.headers.get("authorization")) { try { await requireSuperAdmin(req); allowed = true; } catch { /* fall through to the presenter code */ } }
    if (!allowed && process.env.POLL_PRESENTER_CODE && safeEqual(body.code, process.env.POLL_PRESENTER_CODE)) allowed = true;
    if (!allowed) return error(403, process.env.POLL_PRESENTER_CODE ? "Wrong presenter code." : "No presenter code is set (POLL_PRESENTER_CODE) and you are not signed in as the owner.");
    const { blobs } = await s.list({ prefix: "vote/" });
    for (const b of blobs) await s.delete(b.key);
    const round = ((await s.get("round", { type: "json" })) ?? 1) + 1;
    await s.setJSON("round", round);
    console.log(`[poll] reset round=${round}`);
    return json(await tally());
  }

  if (!hit(`poll-vote:${bucket}`, { limit: 30, windowMs: 60_000 })) return error(429, "Too many votes from this connection. Wait a minute.");
  if (typeof body.option !== "string" || !POLL_OPTIONS.includes(body.option)) return error(400, "Unknown option.");
  if (typeof body.voter !== "string" || !/^[a-f0-9]{32}$/.test(body.voter)) return error(400, "Missing device id.");
  const round = (await s.get("round", { type: "json" })) ?? 1;
  const key = `vote/${createHash("sha256").update(`${round}|${body.voter}`).digest("hex").slice(0, 40)}`;
  if (await s.get(key, { type: "json" })) return json({ ...(await tally()), alreadyVoted: true }, { status: 409 });
  const { blobs } = await s.list({ prefix: "vote/" });
  if (blobs.length >= MAX_VOTES) return error(429, "The poll is full.");
  await s.setJSON(key, { option: body.option });
  return json({ ...(await tally()), alreadyVoted: false });
});

export const config = { path: "/api/poll", rateLimit: { windowLimit: 240, windowSize: 60, aggregateBy: ["ip", "domain"] } };
