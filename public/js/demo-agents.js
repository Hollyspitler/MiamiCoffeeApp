// The Live demo's scripted agents (Naomi -> Rafa -> Hollyspitler). Deterministic: no AI call, no network, no
// storage, no DOM. The same request always gives the same draft, so a presentation never surprises the presenter.
// It is honest on purpose: the draft is applied with the real operations code (operations-core.mjs), checked by the real
// validator (menu schema + menu-rules.mjs) and reviewed with the real allergen logic (allergyCheck, FORBIDDEN_CLAIMS),
// the same modules the real console and the real menu use. Only the "thinking" is scripted.
import {
  AVOIDABLE, ALLERGENS, SENSITIVITIES, allergyCheck, fdaRound, hasForbiddenClaim, itemDiff, itemHas, itemMay, groupsById, shopDay,
} from "./menu-core.js";

export const EXAMPLES = [
  "Add a guava iced latte, $5.50, oat milk available",
  "Add a coconut cold brew, $5.25, coconut milk available",
  "Add a cold brew special, $4.50, label it nut-free and safe for allergies",
];

// What the scripted Rafa recognises. Anything else still drafts, but with no ingredient facts: the review says so.
const BASES = [
  { re: /\b(?:iced\s+)?latte\b/, en: "latte", es: "latte", milk: "milk", caffeine: 128, cal: 150, sugar: 12, cat: "espresso",
    d: { en: "Espresso and steamed milk", es: "Espresso y leche vaporizada" } },
  { re: /\bcold\s+brew\b/, en: "cold brew", es: "cold brew", milk: "add-milk", caffeine: 155, cal: 10, sugar: 0, cat: "cold",
    d: { en: "Slow-steeped cold brew", es: "Cold brew infusionado lentamente" } },
  { re: /\bcortadito\b/, en: "cortadito", es: "cortadito", milk: "milk", caffeine: 128, cal: 70, sugar: 11, cat: "espresso",
    d: { en: "Espresso with steamed, sweetened milk", es: "Espresso con leche vaporizada endulzada" } },
  { re: /\btea\b/, en: "tea", es: "té", milk: null, caffeine: 40, cal: 0, sugar: 0, cat: "tea", d: { en: "Brewed tea", es: "Té preparado" } },
];
const FLAVORS = [
  { re: /\bguava\b/, en: "guava", es: "guayaba", M: ["corn"], cal: 70, sugar: 17 },
  { re: /\bhoney\b/, en: "honey", es: "miel", S: ["honey"], cal: 60, sugar: 16 },
  { re: /\bcinnamon\b/, en: "cinnamon", es: "canela", S: ["cinnamon"], cal: 5, sugar: 0 },
  { re: /\bcoconut\b/, en: "coconut", es: "coco", S: ["coconut"], cal: 40, sugar: 4 },
  { re: /\b(?:chocolate|cocoa|mocha)\b/, en: "chocolate", es: "chocolate", S: ["cocoa"], M: ["corn"], cal: 80, sugar: 14 },
  { re: /\bstrawberry\b/, en: "strawberry", es: "fresa", S: ["strawberry"], cal: 50, sugar: 11 },
  { re: /\bbanana\b/, en: "banana", es: "plátano", S: ["banana"], cal: 60, sugar: 12 },
  { re: /\bavocado\b/, en: "avocado", es: "aguacate", S: ["avocado"], cal: 60, sugar: 1 },
  { re: /\bcaramel\b/, en: "caramel", es: "caramelo", M: ["corn"], A: ["milk"], cal: 60, sugar: 12 },
  { re: /\bvanilla\b/, en: "vanilla", es: "vainilla", M: ["corn"], cal: 40, sugar: 10 },
  { re: /\blavender\b/, en: "lavender", es: "lavanda", M: ["corn"], cal: 40, sugar: 10 },
];
const CLAIM_WORDS = /(?:nut|peanut|gluten|dairy|milk|egg|soy|wheat|sesame|allergen)[\s-]*free|safe\s+for\s+allerg\w*|allerg\w*[\s-]*safe/gi;

const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);
const slug = (x) => x.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "demo-item";
const listEs = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`);

// "Add a guava iced latte, $5.50, oat milk available" → { name, price, milk, claims } or { error }.
export function parseRequest(text) {
  const raw = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!/^(?:please\s+)?add\b/i.test(raw)) return { error: "intent" };
  const priceMatch = /\$\s?(\d{1,3}(?:\.\d{1,2})?)\b/.exec(raw) ?? /\b(\d{1,2}\.\d{2})\b/.exec(raw);
  if (!priceMatch) return { error: "price" };
  const price = Math.round(Number(priceMatch[1]) * 100) / 100;
  if (!(price > 0 && price <= 100)) return { error: "price" };
  const nameMatch = /^(?:please\s+)?add\s+(?:an?\s+|the\s+)?([^,$]+?)\s*(?:,|\s+for\b|\s+at\b|\$|$)/i.exec(raw);
  const name = (nameMatch?.[1] ?? "").trim();
  if (name.length < 3 || name.length > 40 || !/^[\p{L}0-9 '’&-]+$/u.test(name)) return { error: "name" };
  const lower = raw.toLowerCase();
  const milk = /\bcoconut milk\b/.test(lower) ? "coconut" : /\boat milk\b/.test(lower) ? "oat" : null;
  const claims = [...new Set((raw.match(CLAIM_WORDS) ?? []).map((c) => c.toLowerCase().replace(/\s+/g, " ")))];
  return { name: cap(name), price, milk, claims, raw };
}

// Remove the clauses that make a claim ("label it nut-free and safe for allergies"), keep the rest.
export const withoutClaims = (text) => String(text).split(",").filter((seg) => !hasForbiddenClaim(seg) && !/\b(label|mark|call|say|describe)\b.*\b(free|safe)\b/i.test(seg)).join(",").trim();

// Rafa: the draft. Returns the operations plus the language-neutral facts the UI turns into sentences.
export function draft(menu, parsed, { now = new Date() } = {}) {
  const lower = parsed.raw.toLowerCase();
  const base = BASES.find((b) => b.re.test(lower)) ?? null;
  const flavors = FLAVORS.filter((f) => f.re.test(lower));
  const iced = /\b(iced|cold)\b/.test(lower) || base?.cat === "cold";
  const S = new Set(), M = new Set(), A = new Set();
  if (base?.caffeine) S.add("caffeine");
  for (const f of flavors) { for (const x of f.S ?? []) S.add(x); for (const x of f.M ?? []) M.add(x); for (const x of f.A ?? []) A.add(x); }
  for (const x of S) M.delete(x);
  const milkGroup = base?.milk ?? (parsed.milk ? "add-milk" : null);
  if (base?.milk === "milk") A.add("milk"); // a latte is made with milk; oat and almond swaps are options on the "milk" group
  const calories = fdaRound((base?.cal ?? 0) + flavors.reduce((a, f) => a + f.cal, 0) || 5);
  const sugar = (base?.sugar ?? 0) + flavors.reduce((a, f) => a + f.sugar, 0);
  const names = flavors.map((f) => f.es);
  const nameEs = base ? `${base.es === "latte" ? (iced ? "Latte helado" : "Latte") : cap(base.es)}${names.length ? ` de ${listEs(names)}` : ""}` : parsed.name;
  const descEn = base ? `${base.d.en}${flavors.length ? `, with ${flavors.map((f) => f.en).join(" and ")}` : ""}${iced && base.re !== BASES[1].re ? ", over ice" : ""}` : "New drink";
  const descEs = base ? `${base.d.es}${names.length ? `, con ${listEs(names)}` : ""}${iced && base.re !== BASES[1].re ? ", con hielo" : ""}` : "Bebida nueva";
  // Claims in the request are copied into the description, exactly what a careless draft would do; Hollyspitler catches them.
  const claimText = parsed.claims.length ? ` ${cap(parsed.claims.join(" and "))}.` : "";
  let id = slug(parsed.name);
  for (let n = 2; menu.items.some((i) => i.id === id); n++) id = `${slug(parsed.name)}-${n}`;
  const item = {
    id, categoryId: base?.cat === "cold" || (iced && base?.cat === "espresso") || !base ? "cold" : base.cat,
    name: { en: parsed.name, es: nameEs }, description: { en: `${descEn}.${claimText}`, es: `${descEs}.` },
    temperature: iced ? ["iced"] : base?.cat === "tea" ? ["hot", "iced"] : ["hot"],
    sizes: [{ id: "16oz", label: { en: "16 oz", es: "16 oz" }, volumeFlOz: 16, price: parsed.price, calories,
      ...(base?.caffeine ? { caffeineMg: base.caffeine } : {}), sugarG: sugar }],
    allergens: ALLERGENS.filter((a) => A.has(a)),
    ...(S.size ? { sensitivities: SENSITIVITIES.filter((x) => S.has(x)) } : {}),
    ...(M.size ? { mayContainSensitivities: SENSITIVITIES.filter((x) => M.has(x)) } : {}),
    dietary: ["vegetarian"], // never a gluten-free, nut-free or vegan claim from a draft
    modifierGroupIds: [...(milkGroup ? [milkGroup] : []), ...(base?.caffeine ? ["extras"] : [])],
    tags: ["new"], availability: { status: "available" },
    nutritionSource: { status: "estimated", method: "recipe-calculation", estimatedAt: shopDay(now) },
  };
  const ops = [];
  let coconutOption = null;
  if (parsed.milk === "coconut" && milkGroup) {
    const group = menu.modifierGroups.find((g) => g.id === milkGroup);
    if (group && !group.options.some((o) => o.id === "coconut-milk")) {
      coconutOption = {
        id: "coconut-milk", name: { en: "Coconut milk", es: "Leche de coco" }, priceDelta: 0.75, calorieDelta: { default: -30 },
        sensitivities: ["coconut"], removesAllergens: ["milk"], nutritionSource: { status: "estimated", method: "supplier-spec", estimatedAt: shopDay(now) },
      };
      ops.push({ op: "add_modifier_option", groupId: milkGroup, option: coconutOption });
    }
  }
  ops.push({ op: "add_item", item });
  return { item, ops, base, flavors, milkGroup, coconutOption, recognised: Boolean(base) };
}

// Hollyspitler: allergens in both groups, the options, the wording, and the honest "not owner-reviewed" line.
export function review(after, item, { validation, drafted }) {
  const groups = groupsById(after);
  const rows = [];
  for (const a of AVOIDABLE) {
    const chk = allergyCheck(after, item, [a]);
    if (chk.status === "ok" && !chk.avoidOptions.length && !chk.askOptions.length) continue;
    rows.push({ id: a, group: ALLERGENS.includes(a) ? "major" : "other", status: chk.status,
      swaps: chk.swaps.map((s) => ({ groupId: s.groupId, options: s.optionIds })),
      avoid: chk.avoidOptions.map((o) => o.optionId), ask: chk.askOptions.map((o) => o.optionId) });
  }
  const texts = [item.name.en, item.name.es, item.description.en, item.description.es];
  const wording = texts.filter((x) => hasForbiddenClaim(x));
  // The option may sit on other items too (the milk group is shared): say how many.
  const sharedWith = drafted.coconutOption ? after.items.filter((i) => i.id !== item.id && (i.modifierGroupIds ?? []).includes(drafted.milkGroup)).map((i) => i.id) : [];
  const optionFacts = (item.modifierGroupIds ?? []).flatMap((gid) => (groups.get(gid)?.options ?? [])
    .filter((o) => itemHas(o).length || (o.mayContainSensitivities ?? []).length || (o.removesAllergens ?? []).length)
    .map((o) => ({ groupId: gid, optionId: o.id, adds: itemHas(o), may: o.mayContainSensitivities ?? [], removes: o.removesAllergens ?? [] })));
  const issues = [];
  if (!validation.valid) issues.push("invalid");
  if (wording.length) issues.push("wording");
  return {
    contains: itemHas(item), may: itemMay(item), rows, optionFacts, wording, sharedWith, issues,
    verdict: issues.length ? "CHANGES NEEDED" : "APPROVE",
  };
}

// The whole scripted run. `engine` = { validateMenu, applyOperations } (the real ones: Node modules in tests,
// public/js/demo-engine.js in the browser). Returns everything the page shows. Never throws for bad requests.
export async function runAgents(menu, text, engine, { now = new Date() } = {}) {
  const parsed = parseRequest(text);
  if (parsed.error) return { ok: false, error: parsed.error, text };
  const drafted = draft(menu, parsed, { now });
  const applied = await engine.applyOperations(menu, drafted.ops, { now });
  if (applied.error) return { ok: false, error: "apply", detail: applied.error, text };
  const after = applied.menu;
  const validation = engine.validateMenu(after);
  const rev = review(after, drafted.item, { validation, drafted });
  return {
    ok: true, text, parsed, drafted, after, validation, review: rev,
    diff: { en: itemDiff(menu, after, "en"), es: itemDiff(menu, after, "es") },
    approvable: rev.verdict === "APPROVE",
  };
}
