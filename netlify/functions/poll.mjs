// Class demo poll (ADR 0017). Anonymous, one vote per device, counts in Netlify Blobs (store "poll").
//   GET  /api/poll                       → { options, counts, total, round }
//   POST /api/poll { option, voter }     → records one vote. voter = random 32-hex id made in the visitor's browser.
//   POST /api/poll { reset: true, code } → clears the votes. Needs a signed-in super_admin OR the presenter code
//                                          (Netlify env var POLL_PRESENTER_CODE; never in the repo).
//   Mystery Cup (class game, same store, same limits):
//   POST { mystery: "start", code, itemId? }   presenter: picks a build from the menu, clears the guesses. The answer is stored server-side.
//   POST { mystery: "guess", guess, voter }    anyone: ONE guess per device per round, refused after the reveal.
//   POST { mystery: "reveal", code }           presenter: only now does GET return the answer and the counts.
//   GET returns mystery: { active, round, build, revealed, guesses, result? }. `result` exists only after the reveal.
// Only the known options are accepted, the body is tiny, and every caller is rate limited (hashed bucket, no address kept).
import { createHash } from "node:crypto";
import { store } from "./_lib/stores.mjs";
import { json, error, methodNotAllowed, readJson, handle, sameOrigin } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { hit, bucketOf, safeEqual } from "./_lib/limits.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { pickBuild, mysteryAnswer, cleanGuess, tallyGuesses } from "./_lib/mystery-core.mjs";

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

// The Mystery Cup state a phone may see. The answer and counts are included ONLY after the presenter has revealed.
async function mysteryView(s) {
  const m = await s.get("mystery", { type: "json" });
  if (!m) return { active: false, round: 0, revealed: false, guesses: 0 };
  const { blobs } = await s.list({ prefix: "guess/" });
  const view = { active: true, round: m.round, build: m.build, revealed: Boolean(m.revealed), guesses: blobs.length };
  if (m.revealed) {
    const answer = await s.get("mystery-answer", { type: "json" });
    const guesses = [];
    for (const b of blobs) { const v = await s.get(b.key, { type: "json" }); if (v && Array.isArray(v.guess)) guesses.push(v.guess); }
    view.result = { contains: answer.contains, may: answer.may, ...tallyGuesses(guesses, answer.contains) };
  }
  return view;
}
async function presenterAllowed(req, body) {
  if (req.headers.get("authorization")) { try { await requireSuperAdmin(req); return true; } catch { /* fall through to the presenter code */ } }
  return Boolean(process.env.POLL_PRESENTER_CODE && safeEqual(body.code, process.env.POLL_PRESENTER_CODE));
}

export default handle("poll", async (req) => {
  const bucket = bucketOf(req);
  if (req.method === "GET") {
    if (!hit(`poll-get:${bucket}`, { limit: 120, windowMs: 60_000 })) return error(429, "Too many requests.");
    return json({ ...(await tally()), mystery: await mysteryView(store("poll")) });
  }
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  if (!sameOrigin(req)) return error(403, "cross-origin request refused");
  const body = await readJson(req, 512);
  const s = store("poll");

  if (typeof body.mystery === "string") {
    if (body.mystery === "guess") {
      if (!hit(`poll-vote:${bucket}`, { limit: 30, windowMs: 60_000 })) return error(429, "Too many guesses from this connection. Wait a minute.");
      if (typeof body.voter !== "string" || !/^[a-f0-9]{32}$/.test(body.voter)) return error(400, "Missing device id.");
      const guess = cleanGuess(body.guess);
      if (!guess) return error(400, "Pick allergens from the list, or none.");
      const m = await s.get("mystery", { type: "json" });
      if (!m) return error(409, "There is no Mystery Cup round right now.");
      if (m.revealed) return error(409, "This round has been revealed.");
      const key = `guess/${createHash("sha256").update(`m${m.round}|${body.voter}`).digest("hex").slice(0, 40)}`;
      if (await s.get(key, { type: "json" })) return json({ mystery: await mysteryView(s), alreadyGuessed: true }, { status: 409 });
      const { blobs } = await s.list({ prefix: "guess/" });
      if (blobs.length >= MAX_VOTES) return error(429, "This round is full.");
      await s.setJSON(key, { guess });
      return json({ mystery: await mysteryView(s), alreadyGuessed: false });
    }
    if (!hit(`poll-mystery:${bucket}`, { limit: 20, windowMs: 60_000 })) return error(429, "Too many attempts. Wait a minute.");
    if (!(await presenterAllowed(req, body))) return error(403, process.env.POLL_PRESENTER_CODE ? "Wrong presenter code." : "No presenter code is set (POLL_PRESENTER_CODE) and you are not signed in as the owner.");
    if (body.mystery === "start") {
      const { menu } = await currentMenu();
      const build = pickBuild(menu, { itemId: typeof body.itemId === "string" ? body.itemId : undefined });
      if (!build) return error(400, "No suitable item for a Mystery Cup round.");
      
      for (const b of (await s.list({ prefix: "guess/" })).blobs) await s.delete(b.key);
      const round = ((await s.get("mround", { type: "json" })) ?? 0) + 1; // never reused, even after a reset, so phones never mix rounds
      await s.setJSON("mround", round);
      await s.setJSON("mystery-answer", mysteryAnswer(menu, build));
      await s.setJSON("mystery", { round, build, revealed: false });
      console.log(`[poll] mystery start round=${round}`);
      return json({ mystery: await mysteryView(s) });
    }
    if (body.mystery === "reveal") {
      const m = await s.get("mystery", { type: "json" });
      if (!m) return error(409, "There is no Mystery Cup round to reveal.");
      await s.setJSON("mystery", { ...m, revealed: true });
      console.log(`[poll] mystery reveal round=${m.round}`);
      return json({ mystery: await mysteryView(s) });
    }
    return error(400, "Unknown Mystery Cup action.");
  }

  if (body.reset === true) {
    if (!hit(`poll-reset:${bucket}`, { limit: 5, windowMs: 60_000 })) return error(429, "Too many attempts. Wait a minute.");
    let allowed = false;
    if (req.headers.get("authorization")) { try { await requireSuperAdmin(req); allowed = true; } catch { /* fall through to the presenter code */ } }
    if (!allowed && process.env.POLL_PRESENTER_CODE && safeEqual(body.code, process.env.POLL_PRESENTER_CODE)) allowed = true;
    if (!allowed) return error(403, process.env.POLL_PRESENTER_CODE ? "Wrong presenter code." : "No presenter code is set (POLL_PRESENTER_CODE) and you are not signed in as the owner.");
    const { blobs } = await s.list({ prefix: "vote/" });
    for (const b of blobs) await s.delete(b.key);
    for (const b of (await s.list({ prefix: "guess/" })).blobs) await s.delete(b.key);
    await s.delete("mystery"); await s.delete("mystery-answer");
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
