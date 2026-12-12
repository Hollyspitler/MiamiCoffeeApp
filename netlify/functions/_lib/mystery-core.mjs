// Mystery Cup (class game): pure logic, no network and no storage. Shared by the poll Function and the unit tests.
// A round shows ONE build (item + size + chosen options) without its allergens. Phones guess which of the nine major allergens
// it contains; the presenter reveals the answer from the menu data. Only counts are kept: no names, no personal data.
import { ALLERGENS, buildTotals, defaultSelections, groupsById, isDrink } from "../../../public/js/menu-core.js";

export const NONE = "none";

// Builds worth playing: a drink whose chosen OPTION brings in an allergen the plain recipe does not have (a guava cold foam adds milk,
// almond milk adds tree nuts), so the answer is "hidden" in the build. Builds with a "may contain" line are left out so the scoring
// stays about what the recipe CONTAINS; the reveal still shows any may-contain line from the data.
export function mysteryCandidates(menu) {
  const groups = groupsById(menu), out = [];
  for (const it of menu.items) {
    if (!it.modifierGroupIds?.length || !isDrink(menu, it) || it.availability?.status === "hidden") continue;
    const def = defaultSelections(menu, it), sizeId = it.sizes[0].id;
    const base = buildTotals(menu, it, sizeId, def);
    for (const gid of it.modifierGroupIds) for (const o of groups.get(gid)?.options ?? []) {
      if (o.available === false || def[gid]?.includes(o.id)) continue;
      const selections = structuredClone(def);
      selections[gid] = groups.get(gid).selection === "single" ? [o.id] : [...(def[gid] ?? []), o.id];
      const t = buildTotals(menu, it, sizeId, selections);
      const hidden = t.allergens.filter((a) => !base.allergens.includes(a));
      if (hidden.length && !t.mayContain.length) out.push({ itemId: it.id, sizeId, selections, hidden, contains: t.allergens });
    }
  }
  return out;
}

// The correct answer for a build, straight from the menu data.
export function mysteryAnswer(menu, build) {
  const it = menu.items.find((i) => i.id === build?.itemId);
  if (!it) return null;
  const t = buildTotals(menu, it, build.sizeId, build.selections);
  return { contains: t.allergens, may: t.mayContain };
}

// A guess is a list of allergen ids, or ["none"] for "I think none". Anything else is refused.
export function cleanGuess(g) {
  if (!Array.isArray(g) || g.length < 1 || g.length > ALLERGENS.length) return null;
  const set = [...new Set(g)];
  if (set.some((x) => x !== NONE && !ALLERGENS.includes(x))) return null;
  if (set.includes(NONE)) return set.length === 1 ? [] : null; // "none" can't be mixed with an allergen
  return ALLERGENS.filter((a) => set.includes(a));
}
// One guess against the answer: exactly right, which allergens were missed, which were added that are not there.
export function scoreGuess(guess, contains) {
  const missed = contains.filter((a) => !guess.includes(a)), extra = guess.filter((a) => !contains.includes(a));
  return { exact: !missed.length && !extra.length, missed, extra };
}
// Counts only. `guesses` is a list of cleaned guesses. exact + missedSome + extraOnly = total.
export function tallyGuesses(guesses, contains) {
  const r = { total: guesses.length, exact: 0, missedSome: 0, extraOnly: 0, perAllergen: Object.fromEntries(ALLERGENS.map((a) => [a, 0])), none: 0 };
  for (const g of guesses) {
    const s = scoreGuess(g, contains);
    if (s.exact) r.exact++; else if (s.missed.length) r.missedSome++; else r.extraOnly++;
    for (const a of g) r.perAllergen[a]++;
    if (!g.length) r.none++;
  }
  return r;
}
// Picks one candidate (rand is injectable for tests); a presenter can force an item with `itemId`.
export function pickBuild(menu, { itemId, rand = Math.random } = {}) {
  const all = mysteryCandidates(menu), pool = itemId ? all.filter((c) => c.itemId === itemId) : all;
  if (!pool.length) return null;
  const { itemId: id, sizeId, selections } = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  return { itemId: id, sizeId, selections };
}
