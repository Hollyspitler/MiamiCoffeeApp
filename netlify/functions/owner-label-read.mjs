// AI label reading for the owner (super_admin only).
//   POST /api/owner/label-read { action: "read", image: <base64>, mediaType: "image/jpeg|png|webp" }  → { source, reading, target, impact, warnings }
//   POST /api/owner/label-read { action: "read", useSample: true }                                  → the same, from a made-up sample label (no model call)
//   POST /api/owner/label-read { action: "propose", reading, target? }                              → { proposal, impact } (a normal proposal: the owner must Approve)
// The photo is processed in memory and never stored. Claude (sonnet) can only answer through the record_label tool; the answer is
// validated against a strict schema (label-core.mjs) and is untrusted data, never instructions. With no ANTHROPIC_API_KEY the "read"
// action returns the labelled SAMPLE result instead of calling anything. The model never writes the menu: it only feeds Allergen Ripple,
// which makes operations for the usual proposal path.
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { json, error, methodNotAllowed, readJson, handle, HttpError } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { store } from "./_lib/stores.mjs";
import { hit } from "./_lib/limits.mjs";
import { claudeClient, modelId } from "./_lib/claude.mjs";
import { LABEL_TOOL, LABEL_SYSTEM, LABEL_MEDIA_TYPES, MAX_LABEL_BYTES, SAMPLE_READING, validateReading, readingImpact } from "./_lib/label-core.mjs";

const MAGIC = { "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, "image/png": (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" };
const WARN = "Read by AI from your photo. Check every line against the label before you approve anything.";

async function readWithClaude(image, mediaType) {
  const params = { model: modelId("sonnet"), max_tokens: 1500, temperature: 0, system: LABEL_SYSTEM, tools: [LABEL_TOOL], tool_choice: { type: "tool", name: LABEL_TOOL.name },
    messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mediaType, data: image } }, { type: "text", text: "Read this supplier label and call record_label." }] }] };
  const client = claudeClient(), opts = { signal: AbortSignal.timeout(45_000) };
  let msg;
  try { msg = await client.messages.create(params, opts); }
  catch (e) {
    // Some models do not accept a temperature setting: retry once without it. Any other failure stops here.
    if (e instanceof Anthropic.APIError && e.status === 400) { const { temperature, ...rest } = params; msg = await client.messages.create(rest, opts); } else throw e;
  }
  const use = (msg.content ?? []).find((b) => b.type === "tool_use" && b.name === LABEL_TOOL.name);
  if (!use) throw new HttpError(502, "The reading did not come back in the expected form. Try a clearer photo, or type the label into the Supplier label tool.");
  return use.input;
}

export default handle("owner-label-read", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const user = await requireSuperAdmin(req); // Origin check, Bearer token, role from public.profiles for THIS request
  if (!hit(`label-read:${user.userId}`, { limit: 10, windowMs: 60_000 })) return error(429, "Too many label readings. Wait a minute.");
  const body = await readJson(req, MAX_LABEL_BYTES);
  const base = await currentMenu();

  if (body.action === "propose") {
    const v = validateReading(body.reading);
    if (!v.ok) return error(400, v.error);
    const target = body.target && typeof body.target === "object" ? { ...(typeof body.target.ingredientId === "string" ? { ingredientId: body.target.ingredientId.slice(0, 60) } : {}), ...(typeof body.target.optionId === "string" ? { optionId: body.target.optionId.slice(0, 60) } : {}) } : null;
    const { target: tgt, impact } = readingImpact(base.menu, v.reading, target && (target.ingredientId || target.optionId) ? target : null);
    if (!impact) return error(400, "No menu ingredient matches this product. Pick one first.");
    if (!impact.operations.length) return json({ proposal: null, impact, note: "Every affected item already shows this label's allergens. Nothing to propose." });
    const name = v.reading.productName.value || "supplier product";
    const built = await buildProposal({ summary: `${name}: new supplier label read by AI from a photo (owner checked), update allergens and ask for a re-check`, operations: impact.operations.slice(0, 40) },
      { base: base.menu, baseText: base.text, baseSha: base.sha, agent: "food-labeling-compliance", requestedBy: user.userId, secret: signingSecret() });
    if (built.error) return error(400, built.error);
    await saveProposal(built);
    const alert = { id: randomUUID(), status: "open", created: Date.now(), product: name, affected: impact.items.map((i) => ({ itemId: i.itemId, name: i.name.en })), mayContain: v.reading.mayContain.map((m) => m.id), proposalId: built.id };
    await store("rechecks").setJSON(alert.id, alert);
    console.log(`[label-read] propose ops=${impact.operations.length}`);
    return json({ proposal: proposalView({ ...built, status: "pending" }), impact, tgt });
  }

  if (body.action !== "read") return error(400, "Unknown action.");
  let source = "sample", raw = SAMPLE_READING;
  if (body.useSample !== true) {
    if (typeof body.image !== "string" || !LABEL_MEDIA_TYPES.includes(body.mediaType)) return error(415, "Send a JPEG, PNG or WebP photo.");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body.image)) return error(400, "The photo was not valid base64.");
    const bytes = Buffer.from(body.image, "base64");
    if (!bytes.length || bytes.length > MAX_LABEL_BYTES - 1024) return error(413, "The photo is too large. Use one under 3 MB.");
    if (!MAGIC[body.mediaType](bytes)) return error(415, "That file is not the type it says it is.");
    if (process.env.ANTHROPIC_API_KEY) {
      try { raw = await readWithClaude(body.image, body.mediaType); source = "claude"; }
      catch (e) {
        if (e instanceof HttpError) throw e;
        console.error(`[label-read] model call failed: ${e?.name ?? "Error"}${e?.status ? ` status=${e.status}` : ""}`);
        return error(502, "The label could not be read right now. Try again, or use the Supplier label tool and type it.");
      }
    }
  }
  const v = validateReading(raw);
  if (!v.ok) { console.error("[label-read] reading failed validation"); return error(502, "The reading could not be checked, so it was discarded. Try a clearer photo, or type the label into the Supplier label tool."); }
  const { target, impact } = readingImpact(base.menu, v.reading, null);
  const warnings = [WARN, ...(source === "sample" ? [process.env.ANTHROPIC_API_KEY && body.useSample === true ? "SAMPLE: a made-up fictional label for the demo. No photo was read and no AI call was made." : "SAMPLE: ANTHROPIC_API_KEY is not set, so this is a made-up sample result, not your photo."] : []),
    ...v.reading.uncertain.map((u) => `Check ${u.field}: ${u.reason}`),
    ...(v.reading.sensitivities.length || v.reading.maySensitivities.length ? ["Other ingredients were read too. They are shown but not turned into changes: add them with the Supplier label tool if they apply."] : []),
    ...(!impact ? ["No menu ingredient matched this product name. Pick one below."] : [])];
  console.log(`[label-read] source=${source} allergens=${v.reading.contains.length}+${v.reading.mayContain.length}`);
  return json({ source, reading: v.reading, target, impact, warnings });
});

export const config = { path: "/api/owner/label-read", rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] } };
