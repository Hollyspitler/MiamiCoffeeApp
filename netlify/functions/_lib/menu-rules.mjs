// The rules a JSON Schema can't express (unique ids, references, FDA rounding, labelling warnings, diet
// contradictions) and the validateMenu() shape. Pure: the Ajv schema check is passed in, so the Functions (Ajv compiled
// at start-up) and the browser demo (Ajv compiled to standalone code at build time, no eval) share one implementation.
export function semanticCheck(m) {
  const errors = [], warnings = [];
  const dup = (arr, what) => {
    const seen = new Set();
    for (const x of arr ?? []) { if (seen.has(x.id)) errors.push(`duplicate ${what} id "${x.id}"`); seen.add(x.id); }
  };
  dup(m.categories, "category"); dup(m.items, "item"); dup(m.modifierGroups, "modifier group");
  dup(m.ingredients, "ingredient");
  const ingIds = new Set((m.ingredients ?? []).map((x) => x.id)), optIds = new Set(m.modifierGroups.flatMap((g) => g.options.map((o) => o.id)));
  for (const ing of m.ingredients ?? []) for (const oid of ing.optionIds ?? []) if (!optIds.has(oid)) errors.push(`ingredient ${ing.id}: unknown option "${oid}"`);
  for (const it of m.items) for (const iid of it.ingredients ?? []) if (!ingIds.has(iid)) errors.push(`${it.id}: unknown ingredient "${iid}"`);
  const cats = new Set(m.categories.map((c) => c.id)), groups = new Map(m.modifierGroups.map((g) => [g.id, g]));
  for (const g of m.modifierGroups) {
    dup(g.options, `option in ${g.id}`);
    if (g.min > g.max) errors.push(`${g.id}: min is greater than max`);
    if (g.defaultOptionId && !g.options.some((o) => o.id === g.defaultOptionId)) errors.push(`${g.id}: defaultOptionId is not one of its options`);
  }
  const fdaRounded = (c) => (c <= 50 ? c % 5 === 0 : c % 10 === 0);
  for (const it of m.items) {
    if (!cats.has(it.categoryId)) errors.push(`${it.id}: unknown category "${it.categoryId}"`);
    for (const gid of it.modifierGroupIds ?? []) if (!groups.has(gid)) errors.push(`${it.id}: unknown modifier group "${gid}"`);
    dup(it.sizes, `size in ${it.id}`);
    for (const s of it.sizes) if (!fdaRounded(s.calories)) warnings.push(`${it.id}/${s.id}: ${s.calories} Cal isn't FDA-rounded (nearest 5 up to 50, nearest 10 above)`);
    if (it.availability?.seasonal && it.availability.seasonal.start > it.availability.seasonal.end) errors.push(`${it.id}: seasonal start is after its end`);
    for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid)?.options ?? []) {
      if ((o.mayContain ?? []).some((a) => a === "tree-nuts" || a === "peanuts") && it.dietary.includes("nut-free")) warnings.push(`${it.id}: "nut-free" but option ${o.id} may contain nuts (shown on the option)`);
    }
    for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid)?.options ?? []) {
      if ((o.allergens ?? []).some((a) => a === "tree-nuts" || a === "peanuts") && it.dietary.includes("nut-free")) warnings.push(`${it.id}: "nut-free" but option ${o.id} adds nuts (shown on the option)`);
      if ((o.allergens ?? []).includes("milk") && (it.dietary.includes("vegan") || it.dietary.includes("dairy-free"))) warnings.push(`${it.id}: ${it.dietary.includes("vegan") ? "vegan" : "dairy-free"} item offers ${o.id} (milk; shown on the option)`);
    }
    // Second group (sensitivities): wheat items should say gluten too, and an option that adds a sensitivity to a
    // diet-tagged item is shown on the option (same pattern as nut-free and almond milk).
    if (it.allergens.includes("wheat") && !(it.sensitivities ?? []).includes("gluten")) warnings.push(`${it.id}: contains wheat but "gluten" is missing from sensitivities`);
    if ((it.mayContain ?? []).includes("wheat") && !(it.mayContainSensitivities ?? []).includes("gluten") && !(it.sensitivities ?? []).includes("gluten")) warnings.push(`${it.id}: may contain wheat but "gluten" is missing from mayContainSensitivities`);
    for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid)?.options ?? []) {
      if (it.dietary.includes("gluten-free") && ((o.sensitivities ?? []).includes("gluten") || (o.mayContainSensitivities ?? []).includes("gluten"))) warnings.push(`${it.id}: "gluten-free" but option ${o.id} may bring in gluten (shown on the option)`);
    }
    if (it.nutritionSource?.status === "estimated") warnings.push(`${it.id}: nutrition is estimated (labelled "est." until confirmed)`);
  }
  const itemIds = new Set(m.items.map((i) => i.id));
  for (const [k, pick] of Object.entries(m.weatherPicks ?? {})) if (!itemIds.has(pick.itemId)) errors.push(`weatherPicks.${k}: unknown item "${pick.itemId}"`);
  for (const [day, sp] of Object.entries(m.dailySpecials ?? {})) if (!itemIds.has(sp.itemId)) errors.push(`dailySpecials.${day}: unknown item "${sp.itemId}"`);
  return { errors, warnings };
}

// The schema rejects these too (if/then), but its messages are cryptic; say it plainly first.
const CONFLICTS = [
  ["vegan", ["milk", "eggs", "fish", "crustacean-shellfish"]], ["dairy-free", ["milk"]], ["gluten-free", ["wheat"]],
  ["nut-free", ["tree-nuts", "peanuts"]],
];
export function contradictions(m) {
  const out = [];
  for (const [i, it] of (Array.isArray(m?.items) ? m.items : []).entries()) {
    for (const [diet, bad] of CONFLICTS) {
      if (!it?.dietary?.includes(diet)) continue;
      const hit = bad.filter((a) => it.allergens?.includes(a) || (diet === "nut-free" && it.mayContain?.includes(a)));
      if (diet === "gluten-free" && (it.sensitivities?.includes("gluten") || it.mayContainSensitivities?.includes("gluten"))) hit.push("gluten");
      if (hit.length) out.push(`/items/${i} (${it.id}) is marked ${diet} but contains ${hit.join(", ")}`);
    }
  }
  return out;
}

export function makeValidateMenu(validateSchema) {
  return function validateMenu(m) {
    const ok = validateSchema(m);
    const schemaErrors = ok ? [] : [...contradictions(m), ...validateSchema.errors.map((e) => `${e.instancePath || "/"} ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(", ")})` : ""}`)];
    if (!ok) return { valid: false, errors: schemaErrors, warnings: [] };
    const { errors, warnings } = semanticCheck(m);
    return { valid: errors.length === 0, errors, warnings };
  };
}
