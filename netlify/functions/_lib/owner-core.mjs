// Pure logic for the owner tools (no network, no storage, no Node-only APIs), shared by the Functions and by the
// browser demo (bundled into public/js/owner-engine.js). Every tool here returns OPERATIONS for the normal proposal path:
// nothing writes the live menu, and everything that arrives from outside (Square, a photo, a supplier label) is untrusted
// data that lands as "hidden" / "not yet reviewed" until the owner approves and fills the details.
import { ALLERGENS, SENSITIVITIES } from "../../../public/js/menu-core.js";

const uniq = (a) => [...new Set(a)];
const same = (a = [], b = []) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
export const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "item";
export function uniqueId(base, taken) {
  let id = slug(base), n = 2;
  while (taken.has(id)) id = `${slug(base).slice(0, 46)}-${n++}`;
  return id;
}
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// ---------- supplier labels ----------
// Words that mean an allergen or a sensitivity on an ingredient list (English; the owner can also tick them by hand).
const WORDS = {
  milk: /\b(milk|whey|casein|caseinate|lactose|butter|cream|cheese|yogurt|yoghurt)\b/,
  eggs: /\b(eggs?|albumen|albumin|lysozyme)\b/,
  fish: /\b(fish|anchov(y|ies)|salmon|tuna|cod)\b/,
  "crustacean-shellfish": /\b(shrimp|crab|lobster|crustaceans?|shellfish|prawns?)\b/,
  "tree-nuts": /\b(almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|macadamia|tree nuts?|brazil nuts?)\b/,
  peanuts: /\bpeanuts?\b/,
  wheat: /\b(wheat|spelt|semolina|durum|farina)\b/,
  soybeans: /\b(soy|soya|soybeans?|soy lecithin|edamame)\b/,
  sesame: /\b(sesame|tahini)\b/,
  gluten: /\b(gluten|wheat|barley|rye|oats?|malt)\b/,
  oats: /\boats?\b/, "pea-protein": /\bpea (protein|starch)\b/, legumes: /\b(chickpeas?|lentils?|beans?|lupin|legumes?)\b/, molluscs: /\b(clams?|mussels?|oysters?|squid|scallops?|molluscs?|mollusks?)\b/,
  mango: /\bmango(es)?\b/, pineapple: /\bpineapples?\b/, citrus: /\b(oranges?|lemons?|limes?|grapefruit|citrus|citric peel)\b/, kiwi: /\bkiwi(fruit)?\b/, "stone-fruits": /\b(peach(es)?|cherr(y|ies)|apricots?|plums?|nectarines?)\b/,
  apple: /\bapples?\b/, garlic: /\bgarlic\b/, onion: /\bonions?\b/, "food-dyes": /\b(red 40|yellow [56]|blue [12]|fd&c|artificial colou?rs?|tartrazine|caramel colou?r)\b/, aspartame: /\b(aspartame|phenylalanine)\b/, "sugar-alcohols": /\b(sorbitol|xylitol|erythritol|maltitol|mannitol|isomalt)\b/,
    coconut: /\bcoconut\b/, corn: /\b(corn|maize|dextrose|corn syrup|cornstarch)\b/, sulfites: /\b(sulfites?|sulphites?)\b/, mustard: /\bmustard\b/,
  celery: /\bcelery\b/, lupin: /\blupin\b/, cocoa: /\b(cocoa|cacao|chocolate)\b/, cinnamon: /\bcinnamon\b/, caffeine: /\b(caffeine|coffee|tea|guarana|matcha)\b/,
  alcohol: /\b(alcohol|wine|rum|beer|liqueur)\b/, gelatin: /\bgelatin(e)?\b/, honey: /\bhoney\b/, banana: /\bbanana\b/, avocado: /\bavocado\b/, strawberry: /\bstrawberr(y|ies)\b/,
};
const MAY = /(may contain|might contain|traces? of|processed in a facility|made in a facility|shared equipment|produced on (shared )?(equipment|lines))/;

// "Ingredients: oats, water, sunflower oil. Contains: soy. May contain tree nuts." →
// { allergens, sensitivities, mayContain, mayContainSensitivities }. Only what the text says; the owner confirms it.
export function parseLabel(text) {
  const out = { allergens: [], sensitivities: [], mayContain: [], mayContainSensitivities: [] };
  const parts = String(text ?? "").slice(0, 4000).toLowerCase().split(/(?<=[.;\n])\s+/);
  for (const part of parts) {
    const may = MAY.test(part);
    const m = /^(?:contains?|allergens?)\s*:?\s*(.*)$/.exec(part.trim());
    const body = m ? m[1] : part;
    for (const [k, re] of Object.entries(WORDS)) {
      if (!re.test(body)) continue;
      if (ALLERGENS.includes(k)) (may ? out.mayContain : out.allergens).push(k);
      else if (SENSITIVITIES.includes(k)) (may ? out.mayContainSensitivities : out.sensitivities).push(k);
    }
  }
  for (const k of Object.keys(out)) out[k] = uniq(out[k]);
  // Wheat on a label always means gluten too.
  if (out.allergens.includes("wheat") && !out.sensitivities.includes("gluten")) out.sensitivities.push("gluten");
  // Something both listed and "may contain" is listed.
  out.mayContain = out.mayContain.filter((a) => !out.allergens.includes(a));
  out.mayContainSensitivities = out.mayContainSensitivities.filter((a) => !out.sensitivities.includes(a));
  return out;
}

// Diet tags that new allergen facts contradict (the schema rejects the contradiction, so the proposal must drop them first).
// ch = the changed fields of an item: { allergens?, mayContain?, sensitivities?, mayContainSensitivities? }.
export function dietTagsToDrop(ch) {
  const drop = [];
  if ((ch.allergens ?? []).includes("milk")) drop.push("vegan", "dairy-free");
  if ((ch.allergens ?? []).some((a) => ["eggs", "fish", "crustacean-shellfish"].includes(a))) drop.push("vegan");
  if ((ch.allergens ?? []).some((a) => ["tree-nuts", "peanuts"].includes(a)) || (ch.mayContain ?? []).some((a) => ["tree-nuts", "peanuts"].includes(a))) drop.push("nut-free");
  if ((ch.allergens ?? []).includes("wheat") || (ch.sensitivities ?? []).includes("gluten") || (ch.mayContainSensitivities ?? []).includes("gluten")) drop.push("gluten-free");
  return drop;
}

// product: { name, optionId?, itemIds? }  label: { allergens, sensitivities, mayContain, mayContainSensitivities }
// Which items does a changed supplier label touch, and what would change? Never removes anything silently: a tag the new label
// no longer shows is reported as "possible removal, owner decides". Additions become operations.
export function labelImpact(menu, product, label) {
  const lab = { allergens: [], sensitivities: [], mayContain: [], mayContainSensitivities: [], ...label };
  const ops = [], changes = [], affected = new Map();
  const touch = (it, why) => { if (!affected.has(it.id)) affected.set(it.id, { itemId: it.id, name: it.name, why: [] }); affected.get(it.id).why.push(why); };
  const words = norm(product.name);

  // 1. The modifier option that is this product (oat milk, almond milk...), in every group that offers it.
  const optionGroups = product.optionId ? menu.modifierGroups.filter((g) => g.options.some((o) => o.id === product.optionId)) : [];
  for (const g of optionGroups) {
    const o = g.options.find((x) => x.id === product.optionId);
    const add = {
      allergens: lab.allergens.filter((a) => !(o.allergens ?? []).includes(a)), sensitivities: lab.sensitivities.filter((a) => !(o.sensitivities ?? []).includes(a)),
      mayContainSensitivities: lab.mayContainSensitivities.filter((a) => !(o.mayContainSensitivities ?? []).includes(a) && !(o.sensitivities ?? []).includes(a)),
    };
    const gone = {
      allergens: (o.allergens ?? []).filter((a) => !lab.allergens.includes(a)), sensitivities: (o.sensitivities ?? []).filter((a) => !lab.sensitivities.includes(a)),
    };
    if (add.allergens.length || add.sensitivities.length || add.mayContainSensitivities.length) {
      const changesObj = {};
      if (add.allergens.length) changesObj.allergens = uniq([...(o.allergens ?? []), ...add.allergens]);
      if (add.sensitivities.length) changesObj.sensitivities = uniq([...(o.sensitivities ?? []), ...add.sensitivities]);
      if (add.mayContainSensitivities.length) changesObj.mayContainSensitivities = uniq([...(o.mayContainSensitivities ?? []), ...add.mayContainSensitivities]);
      ops.push({ op: "update_modifier_option", groupId: g.id, optionId: o.id, changes: changesObj });
      changes.push({ where: "option", groupId: g.id, optionId: o.id, add, possibleRemoval: gone });
    } else if (gone.allergens.length || gone.sensitivities.length) {
      changes.push({ where: "option", groupId: g.id, optionId: o.id, add, possibleRemoval: gone });
    }
    for (const it of menu.items) if ((it.modifierGroupIds ?? []).includes(g.id)) touch(it, { kind: "option", groupId: g.id, optionId: o.id });
  }
  const optionMay = lab.mayContain; // the schema has no "may contain" allergen on options: shown as a warning on each item that offers the option
  // 2. Items that name the product in their recipe, or that the owner listed.
  const listed = new Set(product.itemIds ?? []);
  for (const it of menu.items) {
    const text = norm(`${it.name.en} ${it.description.en}`);
    const named = words && words.length > 2 && ` ${text} `.includes(` ${words} `);
    if (!named && !listed.has(it.id)) continue;
    touch(it, { kind: "recipe" });
    const add = {
      allergens: lab.allergens.filter((a) => !it.allergens.includes(a)), sensitivities: lab.sensitivities.filter((a) => !(it.sensitivities ?? []).includes(a)),
      mayContain: lab.mayContain.filter((a) => !it.allergens.includes(a) && !(it.mayContain ?? []).includes(a)),
      mayContainSensitivities: lab.mayContainSensitivities.filter((a) => !(it.sensitivities ?? []).includes(a) && !(it.mayContainSensitivities ?? []).includes(a)),
    };
    if (Object.values(add).some((v) => v.length)) {
      const ch = { allergensReviewed: null }; // the facts changed: the owner's "reviewed" date no longer applies
      if (add.allergens.length) ch.allergens = uniq([...it.allergens, ...add.allergens]);
      if (add.sensitivities.length) ch.sensitivities = uniq([...(it.sensitivities ?? []), ...add.sensitivities]);
      if (add.mayContain.length) ch.mayContain = uniq([...(it.mayContain ?? []), ...add.mayContain]);
      if (add.mayContainSensitivities.length) ch.mayContainSensitivities = uniq([...(it.mayContainSensitivities ?? []), ...add.mayContainSensitivities]);
      // A diet tag the new facts contradict has to go (the schema rejects the contradiction anyway).
      const drop = dietTagsToDrop(ch);
      if (drop.length) ch.dietary = it.dietary.filter((d) => !drop.includes(d));
      ops.push({ op: "update_item", itemId: it.id, changes: ch });
      changes.push({ where: "item", itemId: it.id, add, droppedDiet: drop.filter((d) => it.dietary.includes(d)) });
    }
  }
  return {
    product, label: lab, changes, operations: ops,
    affectedItems: [...affected.values()].sort((a, b) => a.itemId.localeCompare(b.itemId)),
    optionMayContain: optionMay, // allergens the label says it MAY contain (shown to owner; ask staff)
    needsRecheck: affected.size > 0 && (ops.length > 0 || optionMay.length > 0 || changes.some((c) => c.possibleRemoval && (c.possibleRemoval.allergens.length || c.possibleRemoval.sensitivities.length))),
  };
}

// ---------- Square ----------
// Tolerant reader for a Square Catalog "list" response (field names follow the public ListCatalog reference; see ADR 0014,
// parts of it unverified): { objects: [{ type: "ITEM", id, item_data: { name, description, category_id, variations: [...] } }] }.
export function parseSquareCatalog(body) {
  const objs = Array.isArray(body?.objects) ? body.objects : [];
  const cats = new Map(objs.filter((o) => o.type === "CATEGORY").map((o) => [o.id, o.category_data?.name ?? ""]));
  const items = [];
  for (const o of objs) {
    if (o.type !== "ITEM" || o.is_deleted || !o.item_data?.name) continue;
    const d = o.item_data;
    const variations = (d.variations ?? []).map((v) => {
      const cents = v.item_variation_data?.price_money?.amount;
      return { id: v.id, name: String(v.item_variation_data?.name ?? "Regular"), priceCents: Number.isInteger(cents) && cents >= 0 && cents <= 10000 ? cents : null };
    }).filter((v) => v.priceCents != null);
    if (!variations.length) continue;
    items.push({ id: o.id, name: String(d.name).slice(0, 80), description: String(d.description ?? "").slice(0, 160), category: cats.get(d.category_id) ?? cats.get(d.categories?.[0]?.id) ?? "", variations });
  }
  return items;
}

export function squareDiff(menu, squareItems, { categoryGuess = true, today = "2026-01-01" } = {}) {
  const ops = [], lines = [], taken = new Set(menu.items.map((i) => i.id));
  const byName = new Map();
  for (const it of menu.items) { byName.set(norm(it.name.en), it); byName.set(norm(it.name.es), it); }
  const seen = new Set();
  for (const sq of squareItems) {
    const it = byName.get(norm(sq.name));
    if (it) {
      seen.add(it.id);
      for (const v of sq.variations) {
        const size = it.sizes.length === 1 ? it.sizes[0] : it.sizes.find((s) => norm(s.label.en) === norm(v.name) || norm(s.id) === norm(v.name));
        if (!size) continue;
        const price = v.priceCents / 100;
        if (Math.abs(size.price - price) > 0.001) {
          ops.push({ op: "set_price", itemId: it.id, sizeId: size.id, price });
          lines.push({ kind: "price", itemId: it.id, name: it.name.en, size: size.id, from: size.price, to: price });
        }
      }
    } else {
      const id = uniqueId(sq.name, taken); taken.add(id);
      const cat = categoryGuess ? menu.categories.find((c) => norm(c.name.en) === norm(sq.category)) : null;
      const sizes = sq.variations.slice(0, 5).map((v, i) => ({ id: uniqueId(v.name === "Regular" ? "each" : v.name, new Set(sq.variations.slice(0, i).map((x) => slug(x.name)))), label: { en: v.name === "Regular" ? "Each" : v.name, es: v.name === "Regular" ? "Unidad" : v.name }, price: v.priceCents / 100, calories: 0 }));
      ops.push({ op: "add_item", item: draftItem(id, cat?.id ?? "food", sq.name, sq.description || `From the POS (Square). Details to be filled in by the owner.`, sizes, today) });
      lines.push({ kind: "add", itemId: id, name: sq.name, price: sizes[0].price });
    }
  }
  const notInPos = menu.items.filter((i) => !seen.has(i.id) && i.availability?.status !== "hidden").map((i) => ({ itemId: i.id, name: i.name.en }));
  return { operations: ops, lines, notInPos };
}

// A draft item from outside the menu (POS, photo): HIDDEN, unconfirmed, no allergens known. The owner fills it in and un-hides it.
export function draftItem(id, categoryId, name, description, sizes, today = "2026-01-01") {
  const text = (s) => ({ en: s.slice(0, 200), es: s.slice(0, 200) });
  return {
    id, categoryId, name: text(name), description: text(`${description}`.slice(0, 170)),
    sizes, allergens: [], dietary: [], tags: [], availability: { status: "hidden" },
    nutritionSource: { status: "estimated", method: "recipe-calculation", estimatedAt: today },
  };
}

// ---------- photo → menu ----------
// rows: [{ name, price }] read from a photo (by the console agent with vision, or the scripted demo). Always hidden drafts.
export function importDraft(menu, rows, { today = "2026-01-01" } = {}) {
  const taken = new Set(menu.items.map((i) => i.id)), ops = [], lines = [], skipped = [];
  const have = new Set(menu.items.flatMap((i) => [norm(i.name.en), norm(i.name.es)]));
  for (const r of (Array.isArray(rows) ? rows : []).slice(0, 40)) {
    const name = String(r?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    const price = Number(r?.price);
    if (!name || !(price > 0 && price <= 100)) { skipped.push({ name, reason: "needs a name and a price" }); continue; }
    if (have.has(norm(name))) { skipped.push({ name, reason: "already on the menu" }); continue; }
    const id = uniqueId(name, taken); taken.add(id);
    const item = draftItem(id, "food", name, "Draft from a menu photo: unconfirmed. The owner checks the name, price, allergens and calories.", [{ id: "each", label: { en: "Each", es: "Unidad" }, price: Math.round(price * 100) / 100, calories: 0 }], today);
    ops.push({ op: "add_item", item });
    lines.push({ itemId: id, name, price });
  }
  return { operations: ops, lines, skipped };
}

// ---------- weekly review ----------
export function weeklyReview(menu, { soldLog = {}, rechecks = [], now = new Date() } = {}) {
  const unreviewed = menu.items.filter((i) => !i.allergensReviewed && i.availability?.status !== "hidden").map((i) => ({ itemId: i.id, name: i.name.en, category: i.categoryId }));
  const drafts = menu.items.filter((i) => i.availability?.status === "hidden").map((i) => ({ itemId: i.id, name: i.name.en }));
  const counts = {};
  for (const [, day] of Object.entries(soldLog)) for (const [id, n] of Object.entries(day)) counts[id] = (counts[id] ?? 0) + (Number(n) || 1);
  const soldPatterns = Object.entries(counts).map(([itemId, times]) => ({ itemId, name: menu.items.find((i) => i.id === itemId)?.name.en ?? itemId, times })).sort((a, b) => b.times - a.times).slice(0, 5);
  const estimated = menu.items.filter((i) => i.nutritionSource?.status === "estimated").length;
  return { unreviewed, drafts, soldPatterns, rechecks, estimated, total: menu.items.length, week: now.toISOString().slice(0, 10) };
}
export const reviewedOp = (itemId, date) => ({ op: "update_item", itemId, changes: { allergensReviewed: { date, by: "owner" } } });

// ---------- audit ----------
const TRACKED = ["allergens", "mayContain", "sensitivities", "mayContainSensitivities"];
// Every allergen-related difference between two menus: items added or removed, tags added or removed, option tags changed.
export function allergenChanges(before, after) {
  const out = [];
  const bi = new Map(before.items.map((i) => [i.id, i])), ai = new Map(after.items.map((i) => [i.id, i]));
  for (const [id, it] of ai) {
    const old = bi.get(id);
    if (!old) { out.push({ kind: "item-added", itemId: id, name: it.name.en, to: Object.fromEntries(TRACKED.map((f) => [f, it[f] ?? []])) }); continue; }
    for (const f of TRACKED) {
      if (!same(old[f], it[f])) out.push({ kind: "item-changed", itemId: id, name: it.name.en, field: f, from: old[f] ?? [], to: it[f] ?? [] });
    }
    if (old.allergensReviewed?.date !== it.allergensReviewed?.date) out.push({ kind: "reviewed", itemId: id, name: it.name.en, from: old.allergensReviewed?.date ?? null, to: it.allergensReviewed?.date ?? null });
  }
  for (const [id, it] of bi) if (!ai.has(id)) out.push({ kind: "item-removed", itemId: id, name: it.name.en, from: Object.fromEntries(TRACKED.map((f) => [f, it[f] ?? []])) });
  const bg = new Map(before.modifierGroups.map((g) => [g.id, g]));
  for (const g of after.modifierGroups) for (const o of g.options) {
    const old = bg.get(g.id)?.options.find((x) => x.id === o.id);
    const f = ["allergens", "mayContain", "removesAllergens", "sensitivities", "mayContainSensitivities"];
    if (!old) { out.push({ kind: "option-added", groupId: g.id, optionId: o.id, name: o.name.en, to: Object.fromEntries(f.map((k) => [k, o[k] ?? []])) }); continue; }
    for (const k of f) if (!same(old[k], o[k])) out.push({ kind: "option-changed", groupId: g.id, optionId: o.id, name: o.name.en, field: k, from: old[k] ?? [], to: o[k] ?? [] });
  }
  return out;
}

// One audit-trail entry, written when a proposal is approved (who asked, which agent, who approved, when, which commit).
export function auditEntry({ proposal, approvedBy, at, commitSha, changes }) {
  return { at, proposalId: proposal.id, summary: proposal.summary, agent: proposal.agent, requestedBy: proposal.requestedBy, approvedBy, commitSha, menuVersion: proposal.menuVersion, changes };
}

// ---------- Allergen Ripple ----------
// "One supplier change, every item it touches." Pure: reads the menu, returns what would change and the operations that would make
// the change. Nothing here writes anything; the operations go through the normal proposal path (owner approves).
// A target is an ingredient from menu.ingredients ({ ingredientId }) or any modifier option ({ optionId }). Items are reached two ways:
//   where "recipe": the item lists the ingredient in its base recipe (item.ingredients)
//   where "option": the item only OFFERS an affected option as a choice (a swap or add-on), so the option carries the change
// additions: [{ allergen, kind: "contains" | "may" }]. A change that is already on the menu is reported as "already" and makes no operation.
const RIPPLE_ALLERGENS = ALLERGENS;
export function rippleChoices(menu) {
  const ing = (menu.ingredients ?? []).map((i) => ({ kind: "ingredient", id: i.id, name: i.name }));
  const taken = new Set((menu.ingredients ?? []).flatMap((i) => i.optionIds ?? []));
  const seen = new Set();
  const opts = [];
  for (const g of menu.modifierGroups) for (const o of g.options) {
    if (taken.has(o.id) || seen.has(o.id)) continue;
    seen.add(o.id); opts.push({ kind: "option", id: o.id, name: o.name });
  }
  return [...ing, ...opts];
}
export function rippleImpact(menu, target, additions) {
  const adds = (additions ?? []).filter((a) => RIPPLE_ALLERGENS.includes(a?.allergen) && (a.kind === "contains" || a.kind === "may"));
  const ing = target?.ingredientId ? (menu.ingredients ?? []).find((i) => i.id === target.ingredientId) : null;
  const optionIds = new Set([...(ing?.optionIds ?? []), ...(target?.optionId ? [target.optionId] : [])]);
  const firstOpt = target?.optionId ? menu.modifierGroups.flatMap((g) => g.options).find((o) => o.id === target.optionId) : null;
  const label = ing?.name ?? firstOpt?.name ?? { en: String(target?.ingredientId ?? target?.optionId ?? ""), es: "", ht: "" };
  const operations = [];

  // Options: every option, in every group, that is this product.
  const options = [];
  for (const g of menu.modifierGroups) for (const o of g.options) {
    if (!optionIds.has(o.id)) continue;
    const changes = adds.map((a) => ({ allergen: a.allergen, kind: a.kind,
      already: (o.allergens ?? []).includes(a.allergen) || (a.kind === "may" && (o.mayContain ?? []).includes(a.allergen)) }));
    const row = { groupId: g.id, optionId: o.id, name: o.name, isDefault: g.defaultOptionId === o.id, changes, needsChange: changes.some((c) => !c.already) };
    options.push(row);
    if (!row.needsChange) continue;
    let allergens = [...(o.allergens ?? [])], may = [...(o.mayContain ?? [])], removes = [...(o.removesAllergens ?? [])];
    for (const c of changes) {
      if (c.already) continue;
      if (c.kind === "contains") { allergens = uniq([...allergens, c.allergen]); may = may.filter((x) => x !== c.allergen); removes = removes.filter((x) => x !== c.allergen); }
      else may = uniq([...may, c.allergen]);
    }
    const ch = {};
    if (!same(allergens, o.allergens)) ch.allergens = allergens;
    if (!same(may, o.mayContain)) ch.mayContain = may;
    if (!same(removes, o.removesAllergens)) ch.removesAllergens = removes.length ? removes : null; // null removes the field
    operations.push({ op: "update_modifier_option", groupId: g.id, optionId: o.id, changes: ch });
  }

  // Items: base recipe first, then items that only offer an affected option.
  const items = [], byId = new Map();
  for (const it of menu.items) {
    if (!ing || !(it.ingredients ?? []).includes(ing.id)) continue;
    const changes = adds.map((a) => ({ allergen: a.allergen, kind: a.kind,
      already: it.allergens.includes(a.allergen) || (a.kind === "may" && (it.mayContain ?? []).includes(a.allergen)) }));
    const row = { itemId: it.id, name: it.name, categoryId: it.categoryId, where: "recipe", changes, needsChange: changes.some((c) => !c.already), offers: [] };
    items.push(row); byId.set(it.id, row);
    if (!row.needsChange) continue;
    let allergens = [...it.allergens], may = [...(it.mayContain ?? [])], sens = [...(it.sensitivities ?? [])], maySens = [...(it.mayContainSensitivities ?? [])];
    for (const c of changes) {
      if (c.already) continue;
      if (c.kind === "contains") {
        allergens = uniq([...allergens, c.allergen]); may = may.filter((x) => x !== c.allergen);
        if (c.allergen === "wheat") sens = uniq([...sens, "gluten"]);
      } else {
        may = uniq([...may, c.allergen]);
        if (c.allergen === "wheat" && !sens.includes("gluten")) maySens = uniq([...maySens, "gluten"]);
      }
    }
    const ch = { allergensReviewed: null }; // the facts changed: the owner's "reviewed" date no longer applies
    if (!same(allergens, it.allergens)) ch.allergens = ALLERGENS.filter((a) => allergens.includes(a));
    if (!same(may, it.mayContain)) ch.mayContain = ALLERGENS.filter((a) => may.includes(a));
    if (!same(sens, it.sensitivities)) ch.sensitivities = sens;
    if (!same(maySens, it.mayContainSensitivities)) ch.mayContainSensitivities = maySens;
    const drop = dietTagsToDrop(ch);
    if (drop.length) ch.dietary = it.dietary.filter((d) => !drop.includes(d));
    row.droppedDiet = drop.filter((d) => it.dietary.includes(d));
    operations.push({ op: "update_item", itemId: it.id, changes: ch });
  }
  for (const it of menu.items) {
    const offered = options.filter((o) => (it.modifierGroupIds ?? []).includes(o.groupId));
    if (!offered.length) continue;
    let row = byId.get(it.id);
    if (!row) {
      const changes = adds.map((a) => ({ allergen: a.allergen, kind: a.kind, already: offered.every((o) => o.changes.find((c) => c.allergen === a.allergen && c.kind === a.kind)?.already) }));
      row = { itemId: it.id, name: it.name, categoryId: it.categoryId, where: "option", changes, needsChange: offered.some((o) => o.needsChange), offers: [] };
      items.push(row); byId.set(it.id, row);
    }
    row.offers = offered.map((o) => ({ groupId: o.groupId, optionId: o.optionId, name: o.name, isDefault: o.isDefault }));
  }
  const text = (en) => en;
  return {
    target: { ...(ing ? { ingredientId: ing.id } : {}), ...(target?.optionId ? { optionId: target.optionId } : {}) }, label, additions: adds,
    options, items, operations,
    counts: { options: options.length, items: items.length, itemsChanged: items.filter((i) => i.needsChange).length, itemsAlready: items.filter((i) => !i.needsChange).length,
      recipe: items.filter((i) => i.where === "recipe").length, viaOption: items.filter((i) => i.where === "option").length, operations: operations.length },
    note: text("Planning data. Nothing changes until the owner approves, and the owner reviews every new allergen fact."),
  };
}
