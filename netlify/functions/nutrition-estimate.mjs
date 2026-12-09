// POST /api/nutrition/estimate (staff)
// body { itemId, includeCaffeine?, sizes: [{ sizeId, ingredients: [{ fdcId, grams }] }] }
// → a set_nutrition proposal with nutritionSource.status "estimated" and the fdcIds, plus the
//   per-size math. Never writes the menu: the owner still approves it like any other proposal.
import { json, error, methodNotAllowed, readJson, handle, requireEnv } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { getFoods, estimateServing } from "./_lib/fdc.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { shopDay } from "../../public/js/menu-core.js";

export default handle("nutrition-estimate", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const { session, setCookie } = requireSession(req);
  const { SESSION_SECRET } = requireEnv("SESSION_SECRET");
  const body = await readJson(req, 32 * 1024);
  const sizes = Array.isArray(body.sizes) ? body.sizes : [];
  if (!sizes.length || sizes.length > 6) return error(400, "Give 1 to 6 sizes, each with ingredients.");
  for (const s of sizes) {
    if (!Array.isArray(s.ingredients) || !s.ingredients.length || s.ingredients.length > 15) return error(400, `Size ${s.sizeId}: give 1 to 15 ingredients.`);
    for (const ing of s.ingredients) {
      if (!Number.isInteger(ing.fdcId) || ing.fdcId < 1) return error(400, "Each ingredient needs a numeric fdcId.");
      if (!(typeof ing.grams === "number" && ing.grams > 0 && ing.grams <= 2000)) return error(400, "Each ingredient needs grams between 0 and 2000.");
    }
  }
  const ids = [...new Set(sizes.flatMap((s) => s.ingredients.map((i) => i.fdcId)))];
  const foods = await getFoods(ids);
  const perSize = sizes.map((s) => ({ sizeId: s.sizeId, ...estimateServing(s.ingredients, foods, { includeCaffeine: Boolean(body.includeCaffeine) }) }));

  const base = await currentMenu();
  const item = base.menu.items.find((i) => i.id === body.itemId);
  if (!item) return error(400, "unknown item");
  const input = {
    summary: `estimate ${item.name.en} nutrition from USDA FoodData Central`,
    operations: [{
      op: "set_nutrition", itemId: item.id,
      sizes: perSize.map(({ sizeId, calories, sugarG, caffeineMg, nutrition }) => ({ sizeId, calories, sugarG, ...(caffeineMg != null ? { caffeineMg } : {}), nutrition })),
      nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: ids, estimatedAt: shopDay() },
    }],
  };
  const built = await buildProposal(input, {
    base: base.menu, baseText: base.text, baseSha: base.sha, agent: "menu-data-nutrition", requestedBy: session.name, secret: SESSION_SECRET,
  });
  if (built.error) return error(400, built.error);
  await saveProposal(built);
  console.log(`[nutrition-estimate] item=${item.id} fdcIds=${ids.length} proposal=${built.proposal.id}`);
  return json({
    estimate: perSize, foods: ids.map((id) => ({ fdcId: id, description: foods.get(id).description, dataType: foods.get(id).dataType })),
    proposal: proposalView({ ...built, status: "pending" }),
  }, { headers: { "Set-Cookie": setCookie } });
});

export const config = { path: "/api/nutrition/estimate" };
