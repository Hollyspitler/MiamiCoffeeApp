// Shared, side-effect-free menu logic. Runs in the browser (customer app and console) and in
// Netlify Functions and unit tests. No DOM, no network.
// Rules: docs/01-use-case-and-menu-data-model.md (FDA formats, allergens, tax, search) and
// docs/05-testing-and-accessibility.md (expected strings).

export const SHOP_TZ = "America/New_York";
export const ALLERGENS = ["milk", "eggs", "fish", "crustacean-shellfish", "tree-nuts", "peanuts", "wheat", "soybeans", "sesame"];
export const DIETS = ["vegan", "vegetarian", "gluten-free", "dairy-free", "nut-free"];

export const STRINGS = {
  en: {
    appName: "Miami Coffee Co.", menu: "Menu", search: "Search", info: "Info", language: "Español", languageLabel: "Ver en español",
    home: "Home", aboutTitle: "About Coffee Co.",
    aboutIntro: "Delicious coffee, drinks and food, made fresh every day with Miami soul.",
    cultureTitle: "Full of Miami culture",
    cultureBody: "Miami is a city of many cultures, and our menu celebrates them: from a strong cafecito and cortadito to empanadas and tropical flavors. Everyone is welcome here, en inglés o en español.",
    freshTitle: "Fresh, healthy ingredients",
    freshBody: "We cook with fresh, wholesome ingredients and show calories, sugar and caffeine for every item, so you can choose what feels good to you.",
    allergyTitle: "Allergy friendly, easy to order",
    allergyBody: "Allergies or dietary needs? We make ordering easy. Our menu has dairy-free and gluten-free sections, filters for vegan, vegetarian and nut-free, and every allergen listed on every item. Tell us what you need and we'll do everything we can to make it work for you.",
    allergyFine: "We share one kitchen, so please tell us about allergies before you order.",
    specialTitle: "Today's special", specialSee: "See it", hoursTitle: "Hours", hoursDays: "Open every day", hoursBody: "6:00 a.m. – 3:00 p.m.", hoursClosed: "Closed on Thanksgiving, Christmas Eve, Christmas Day and Easter Sunday.", seeMenu: "See the menu", findFood: "Find food for my diet",
    contains: "Contains", mayContain: "May contain", noAllergens: "No major allergens in the recipe.",
    adds: "adds", removes: "removes", notDiet: { vegetarian: "not vegetarian", vegan: "not vegan" }, soldOut: "Sold out today", backSoon: "Back soon",
    est: "est.", estExplain: "Estimated from USDA FoodData Central and recipe data. Staff are confirming it.",
    caffeine: "mg caffeine", caffeineLong: "milligrams of caffeine", calories: "calories", size: "Size", options: "Options",
    optional: "Optional", chooseOne: "Choose 1", upTo: "Choose up to {n}", close: "Close", total: "Your build",
    taxLine: "Prices don't include sales tax (7% in Miami-Dade).",
    fda1: "2,000 calories a day is used for general nutrition advice, but calorie needs vary.",
    fda2: "Additional nutrition information available upon request.",
    dfSection: "Dairy-free", gfSection: "Gluten-free", dfAsMade: "Dairy-free as made", dfSwapTitle: "Can be made dairy-free",
    swapLine: "Make it dairy-free: choose {opts}",
    dfNote: "No milk in the recipe. Our kitchen also handles milk, so tell us if you have a milk allergy.",
    gfNote: "Made without gluten ingredients. We also bake with wheat, so we can't rule out cross-contact. Not for celiac disease without asking us first.",
    allergenNotice: "We handle milk, eggs, wheat, soy, tree nuts, peanuts and sesame in our kitchen. We can't guarantee any item is free of allergens. Please tell us about allergies before you order.",
    dietNote: "Diet filters mean the recipe is made without those ingredients. If you have a severe allergy, please talk to our staff.",
    usda: "Nutrition estimates use USDA FoodData Central (public domain, CC0 1.0).",
    searchPlaceholder: "Try “dairy-free drinks under 200 calories”", searchLabel: "Search the menu",
    results: (n) => (n === 1 ? "1 item" : `${n} items`), noResults: "No items match. Try removing a filter.",
    clearFilters: "Clear filters", filters: "Filters", category: "Category", diet: "Diet", allergenFree: "Without",
    maxCal: "Calories", anyCal: "Any calories", upToCal: (n) => `Up to ${n} calories (any size)`,
    caffeineFilter: "Caffeine", withCaffeine: "With caffeine", noCaffeine: "No caffeine", hot: "Hot", iced: "Iced", frozen: "Frozen",
    qualifies: "Sizes that match", staffLink: "Staff sign-in", offline: "You're offline. Showing the saved menu.",
    availabilityStale: "Availability may be out of date.", updated: "Menu updated — tap to refresh",
    installIos: "Install: tap Share, then Add to Home Screen.", installBtn: "Install app", dismiss: "Dismiss",
    nutritionFacts: "Nutrition (per serving)", sugar: "g sugar", photoOf: "Photo",
    skip: "Skip to the menu", loading: "Loading the menu…", menuError: "The menu couldn't load. Check your connection and try again.",
    details: "Options & details", none: "None", temperature: "Hot or iced", pricesTitle: "Prices", nutritionTitle: "Nutrition",
    allergensTitle: "Allergens", installTitle: "Add this menu to your phone", sourcesTitle: "Sources", menuVersion: "Menu version",
    installOther: "Open your browser menu and choose Install app or Add to Home screen.",
    tags: { featured: "Featured", new: "New", seasonal: "Seasonal", "staff-pick": "Staff pick" },
    diets: { vegan: "Vegan", vegetarian: "Vegetarian", "gluten-free": "Gluten-free", "dairy-free": "Dairy-free", "nut-free": "Nut-free" },
    allergens: { milk: "milk", eggs: "eggs", fish: "fish", "crustacean-shellfish": "shellfish", "tree-nuts": "tree nuts",
      peanuts: "peanuts", wheat: "wheat", soybeans: "soy", sesame: "sesame" },
    nutrients: { totalFatG: "Total fat", saturatedFatG: "Saturated fat", transFatG: "Trans fat", cholesterolMg: "Cholesterol",
      sodiumMg: "Sodium", totalCarbohydrateG: "Total carbohydrate", fiberG: "Fiber", sugarG: "Total sugars", proteinG: "Protein" },
  },
  es: {
    appName: "Miami Coffee Co.", menu: "Menú", search: "Buscar", info: "Info", language: "English", languageLabel: "View in English",
    home: "Inicio", aboutTitle: "Sobre Coffee Co.",
    aboutIntro: "Café, bebidas y comida deliciosos, preparados frescos cada día con alma de Miami.",
    cultureTitle: "Llenos de cultura miamense",
    cultureBody: "Miami es una ciudad de muchas culturas, y nuestro menú las celebra: desde un cafecito fuerte y un cortadito hasta empanadas y sabores tropicales. Aquí todos son bienvenidos, en español o en inglés.",
    freshTitle: "Ingredientes frescos y saludables",
    freshBody: "Cocinamos con ingredientes frescos y naturales, y mostramos las calorías, el azúcar y la cafeína de cada producto para que elija lo que le haga sentir bien.",
    allergyTitle: "Amigable con las alergias, fácil de ordenar",
    allergyBody: "¿Alergias o necesidades de dieta? Le facilitamos el pedido. Nuestro menú tiene secciones sin lácteos y sin gluten, filtros vegano, vegetariano y sin nueces, y todos los alérgenos indicados en cada producto. Díganos lo que necesita y haremos todo lo posible para complacerle.",
    allergyFine: "Compartimos una sola cocina, así que avísenos de sus alergias antes de ordenar.",
    specialTitle: "Especial de hoy", specialSee: "Ver", hoursTitle: "Horario", hoursDays: "Abierto todos los días", hoursBody: "6:00 a.m. – 3:00 p.m.", hoursClosed: "Cerrado el Día de Acción de Gracias, Nochebuena, Navidad y Domingo de Pascua.", seeMenu: "Ver el menú", findFood: "Buscar según mi dieta",
    contains: "Contiene", mayContain: "Puede contener", noAllergens: "Sin alérgenos principales en la receta.",
    adds: "agrega", removes: "quita", notDiet: { vegetarian: "no es vegetariano", vegan: "no es vegano" }, soldOut: "Agotado hoy", backSoon: "Vuelve pronto",
    est: "est.", estExplain: "Estimado con datos de USDA FoodData Central y de la receta. El personal lo está confirmando.",
    caffeine: "mg de cafeína", caffeineLong: "miligramos de cafeína", calories: "calorías", size: "Tamaño", options: "Opciones",
    optional: "Opcional", chooseOne: "Elige 1", upTo: "Elige hasta {n}", close: "Cerrar", total: "Tu pedido",
    taxLine: "Los precios no incluyen el impuesto de ventas (7% en Miami-Dade).",
    fda1: "Se usan 2,000 calorías al día como guía general de nutrición, pero las necesidades calóricas varían.",
    fda2: "Hay más información nutricional disponible a pedido.",
    dfSection: "Sin lácteos", gfSection: "Sin gluten", dfAsMade: "Sin lácteos tal como se prepara", dfSwapTitle: "Se puede hacer sin lácteos",
    swapLine: "Sin lácteos: elige {opts}",
    dfNote: "Sin leche en la receta. En nuestra cocina también usamos leche, así que avísenos si tiene alergia a la leche.",
    gfNote: "Hecho sin ingredientes con gluten. También horneamos con trigo, así que no podemos descartar el contacto cruzado. Si tiene celiaquía, consúltenos primero.",
    allergenNotice: "En nuestra cocina manejamos leche, huevo, trigo, soya, frutos secos, maní y ajonjolí. No podemos garantizar que ningún producto esté libre de alérgenos. Por favor avísenos de sus alergias antes de ordenar.",
    dietNote: "Los filtros de dieta indican que la receta se prepara sin esos ingredientes. Si tiene una alergia grave, hable con nuestro personal.",
    usda: "Los estimados de nutrición usan USDA FoodData Central (dominio público, CC0 1.0).",
    searchPlaceholder: "Prueba “bebidas sin lácteos menos de 200 calorías”", searchLabel: "Buscar en el menú",
    results: (n) => (n === 1 ? "1 producto" : `${n} productos`), noResults: "Ningún producto coincide. Quita un filtro.",
    clearFilters: "Quitar filtros", filters: "Filtros", category: "Categoría", diet: "Dieta", allergenFree: "Sin",
    maxCal: "Calorías", anyCal: "Cualquier cantidad", upToCal: (n) => `Hasta ${n} calorías (cualquier tamaño)`,
    caffeineFilter: "Cafeína", withCaffeine: "Con cafeína", noCaffeine: "Sin cafeína", hot: "Caliente", iced: "Frío", frozen: "Frozen",
    qualifies: "Tamaños que coinciden", staffLink: "Acceso del personal", offline: "Sin conexión. Mostrando el menú guardado.",
    availabilityStale: "La disponibilidad puede no estar al día.", updated: "Menú actualizado — toca para recargar",
    installIos: "Instalar: toca Compartir y luego Agregar a inicio.", installBtn: "Instalar app", dismiss: "Cerrar",
    nutritionFacts: "Nutrición (por porción)", sugar: "g de azúcar", photoOf: "Foto",
    skip: "Saltar al menú", loading: "Cargando el menú…", menuError: "No se pudo cargar el menú. Revise su conexión e intente de nuevo.",
    details: "Opciones y detalles", none: "Ninguna", temperature: "Caliente o frío", pricesTitle: "Precios", nutritionTitle: "Nutrición",
    allergensTitle: "Alérgenos", installTitle: "Agregue este menú a su teléfono", sourcesTitle: "Fuentes", menuVersion: "Versión del menú",
    installOther: "Abra el menú del navegador y elija Instalar app o Agregar a la pantalla de inicio.",
    tags: { featured: "Destacado", new: "Nuevo", seasonal: "De temporada", "staff-pick": "Favorito del equipo" },
    diets: { vegan: "Vegano", vegetarian: "Vegetariano", "gluten-free": "Sin gluten", "dairy-free": "Sin lácteos", "nut-free": "Sin nueces" },
    allergens: { milk: "leche", eggs: "huevo", fish: "pescado", "crustacean-shellfish": "mariscos", "tree-nuts": "frutos secos",
      peanuts: "maní", wheat: "trigo", soybeans: "soya", sesame: "ajonjolí" },
    nutrients: { totalFatG: "Grasa total", saturatedFatG: "Grasa saturada", transFatG: "Grasa trans", cholesterolMg: "Colesterol",
      sodiumMg: "Sodio", totalCarbohydrateG: "Carbohidratos totales", fiberG: "Fibra", sugarG: "Azúcares totales", proteinG: "Proteína" },
  },
};

export const t = (lang) => STRINGS[lang] ?? STRINGS.en;
const locale = (lang) => (lang === "es" ? "es-US" : "en-US");

// ---------- numbers ----------
export function formatPrice(n, lang = "en") {
  return new Intl.NumberFormat(locale(lang), { style: "currency", currency: "USD" }).format(n);
}
const num = (n, lang) => new Intl.NumberFormat(locale(lang)).format(n);
// FDA 21 CFR 101.11: nearest 5 up to 50 calories, nearest 10 above 50.
export function fdaRound(c) {
  if (c <= 0) return 0;
  return c <= 50 ? Math.round(c / 5) * 5 : Math.round(c / 10) * 10;
}
export const isEstimated = (item) => item.nutritionSource?.status === "estimated";

// "70 Cal", "210/270 Cal" (two sizes), "60-120 Cal" (three or more), plus "(est.)".
export function calorieLabel(item, lang = "en") {
  const cals = item.sizes.map((s) => s.calories);
  let text;
  if (cals.length === 1) text = `${num(cals[0], lang)} Cal`;
  else if (cals.length === 2) text = `${num(cals[0], lang)}/${num(cals[1], lang)} Cal`;
  else text = `${num(Math.min(...cals), lang)}-${num(Math.max(...cals), lang)} Cal`;
  return isEstimated(item) ? `≈ ${text} (${t(lang).est})` : text;
}
export function priceRange(item, lang = "en") {
  const ps = item.sizes.map((s) => s.price);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  return lo === hi ? formatPrice(lo, lang) : `${formatPrice(lo, lang)}–${formatPrice(hi, lang)}`;
}
export const calorieDelta = (option, sizeId) => option.calorieDelta?.[sizeId] ?? option.calorieDelta?.default ?? 0;
export function deltaLabel(d, lang = "en") {
  if (!d) return "";
  return `${d > 0 ? "+" : "−"}${num(Math.abs(d), lang)} Cal`;
}

// ---------- allergens ----------
const words = (ids, lang) => ids.map((a) => t(lang).allergens[a] ?? a).join(", ");
export function containsLine(allergens, lang = "en") {
  return allergens.length ? `${t(lang).contains}: ${words(allergens, lang)}.` : t(lang).noAllergens;
}
export function mayContainLine(item, lang = "en") {
  return item.mayContain?.length ? `${t(lang).mayContain}: ${words(item.mayContain, lang)}.` : "";
}
// What an option changes for this item, in words: "adds tree nuts; removes milk".
export function optionAllergenNote(item, option, lang = "en") {
  const s = t(lang), parts = [];
  const adds = (option.allergens ?? []).filter((a) => !item.allergens.includes(a));
  const removes = (option.removesAllergens ?? []).filter((a) => item.allergens.includes(a));
  if (adds.length) parts.push(`${s.adds} ${words(adds, lang)}`);
  if (removes.length) parts.push(`${s.removes} ${words(removes, lang)}`);
  for (const d of option.removesDietary ?? []) if (item.dietary?.includes(d) && s.notDiet[d]) parts.push(s.notDiet[d]);
  return parts.join("; ");
}

// ---------- builds (size + options) ----------
export const groupsById = (menu) => new Map(menu.modifierGroups.map((g) => [g.id, g]));

export function defaultSelections(menu, item) {
  const groups = groupsById(menu), sel = {};
  for (const gid of item.modifierGroupIds ?? []) {
    const g = groups.get(gid);
    sel[gid] = g?.defaultOptionId ? [g.defaultOptionId] : [];
  }
  return sel;
}

// Price, calories, caffeine and allergens for one size and a set of option selections.
export function buildTotals(menu, item, sizeId, selections = defaultSelections(menu, item)) {
  const size = item.sizes.find((s) => s.id === sizeId) ?? item.sizes[0];
  const groups = groupsById(menu);
  let price = size.price, calories = size.calories, caffeine = size.caffeineMg ?? null;
  let allergens = new Set(item.allergens);
  const removed = new Set();
  for (const gid of item.modifierGroupIds ?? []) {
    const g = groups.get(gid);
    for (const oid of selections[gid] ?? []) {
      const o = g?.options.find((x) => x.id === oid);
      if (!o) continue;
      price += o.priceDelta;
      calories += calorieDelta(o, size.id);
      if (o.caffeineMgDelta) caffeine = (caffeine ?? 0) + o.caffeineMgDelta;
      for (const a of o.removesAllergens ?? []) removed.add(a);
      for (const a of o.allergens ?? []) allergens.add(a);
    }
  }
  // An option that removes an allergen (oat milk replaces dairy) only removes the item's own one,
  // never one another selected option adds back (guava cold foam still adds milk).
  const added = new Set();
  for (const gid of item.modifierGroupIds ?? []) for (const oid of selections[gid] ?? []) {
    for (const a of groups.get(gid)?.options.find((x) => x.id === oid)?.allergens ?? []) added.add(a);
  }
  for (const a of removed) if (!added.has(a)) allergens.delete(a);
  return {
    // Base calories and option deltas are each FDA-rounded already; the sum is shown as is.
    sizeId: size.id, price: Math.round(price * 100) / 100, calories: Math.max(0, calories), caffeineMg: caffeine,
    allergens: ALLERGENS.filter((a) => allergens.has(a)),
  };
}

export function buildSummary(totals, item, lang = "en") {
  const s = t(lang);
  const parts = [formatPrice(totals.price, lang), `${isEstimated(item) ? "≈ " : ""}${num(totals.calories, lang)} Cal`];
  if (totals.caffeineMg != null) parts.push(`${num(totals.caffeineMg, lang)} ${s.caffeine}`);
  return parts.join(" · ");
}

// ---------- availability ----------
// The shop's calendar date (America/New_York), e.g. "2026-12-09". Sold-out flags reset each day.
export function shopDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const weekday = (now) => new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, weekday: "short" }).format(now).toLowerCase().slice(0, 3);

// Today's special: the staff override for today (from /api/availability) wins over the weekly pick in
// menu.json. Returns { item, note } or null; a special that is sold out or not on today isn't shown.
export const weekdayKey = (now = new Date()) => weekday(now);
export function todaysSpecial(menu, override = null, live = {}, now = new Date()) {
  const pick = override?.itemId ? override : menu?.dailySpecials?.[weekday(now)];
  const item = pick && menu.items.find((it) => it.id === pick.itemId);
  if (!item || itemState(item, live, now) !== "available") return null;
  return { item, note: pick.note ?? null };
}

// "available" | "sold-out" | "back-soon" | "hidden". Live sold-out (Blobs) wins over the JSON default.
export function itemState(item, live = {}, now = new Date()) {
  const a = item.availability ?? { status: "available" };
  if (a.status === "hidden") return "hidden";
  const day = shopDay(now);
  if (a.seasonal && (day < a.seasonal.start || day > a.seasonal.end)) return day < a.seasonal.start ? "hidden" : "back-soon";
  if (a.daysOfWeek?.length && !a.daysOfWeek.map((d) => String(d).toLowerCase().slice(0, 3)).includes(weekday(now))) return "back-soon";
  if (live[item.id]?.soldOut) return "sold-out";
  return a.status === "sold-out" ? "sold-out" : "available";
}

// ---------- search ----------
export const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

const DIET_WORDS = [["dairy-free", /\b(dairy[- ]?free|non[- ]?dairy|sin lacteos|sin leche)\b/], ["vegan", /\b(vegan|vegano|vegana)s?\b/],
  ["vegetarian", /\b(vegetarian|vegetariano|vegetariana)s?\b/], ["gluten-free", /\b(gluten[- ]?free|sin gluten)\b/],
  ["nut-free", /\b(nut[- ]?free|sin nueces|sin frutos secos)\b/]];
const KIND_WORDS = [["drinks", /\b(drinks?|beverages?|bebidas?)\b/], ["food", /\b(food|comida|pastr(?:y|ies)|pasteles?|snacks?)\b/]];
const TEMP_WORDS = [["iced", /\b(iced|cold|frio|fria|frios|frias|helad[oa]s?)\b/], ["hot", /\b(hot|caliente|calientes)\b/]];
const CAFF_WORDS = [["none", /\b(decaf|caffeine[- ]?free|no caffeine|sin cafeina|descafeinado)\b/]];

// Plain-language query → filters, on the device (no AI call, works offline).
export function parseQuery(q) {
  let s = ` ${norm(q)} `;
  const f = { diet: [] };
  for (const [d, re] of DIET_WORDS) if (re.test(s)) { f.diet.push(d); s = s.replace(re, " "); }
  for (const [c, re] of KIND_WORDS) if (re.test(s)) { f.kind = c; s = s.replace(re, " "); }
  for (const [x, re] of TEMP_WORDS) if (re.test(s)) { f.temp = x; s = s.replace(re, " "); }
  for (const [x, re] of CAFF_WORDS) if (re.test(s)) { f.caffeine = x; s = s.replace(re, " "); }
  const cal = s.match(/\b(?:under|below|less than|max|menos de|bajo|hasta)\s+(\d+)\s*(?:cal(?:s|ories|orias)?)?\b/);
  if (cal) { f.maxCal = Number(cal[1]); s = s.replace(cal[0], " "); }
  const text = s.replace(/\b(show me|muestrame|with|con|y|and|the|a|an|el|la|los|las|de|for|para|some|algo)\b/g, " ").trim().replace(/\s+/g, " ");
  if (text) f.text = text;
  return f;
}

// A category says whether it holds drinks or food; older menus without "kind" treat only "food" as food.
export function isDrink(menu, item) {
  const kind = menu.categories?.find((c) => c.id === item.categoryId)?.kind;
  return kind ? kind === "drinks" : item.categoryId !== "food";
}

// Items that are dairy-free (or gluten-free) as made, for the menu's diet sections.
export const dietItems = (menu, diet) => menu.items.filter((it) => it.dietary?.includes(diet));

// Drinks that become dairy-free with a milk swap: every base allergen is milk, and a required single-choice
// group offers an option that removes milk. Returns the options' names (e.g. ["Oat milk", "Almond milk"]).
export function dairyFreeSwaps(menu, item, lang = "en") {
  if (item.dietary?.includes("dairy-free") || !item.allergens?.length || item.allergens.some((a) => a !== "milk")) return [];
  const groups = groupsById(menu);
  for (const gid of item.modifierGroupIds ?? []) {
    const g = groups.get(gid);
    if (g?.selection !== "single") continue;
    const swaps = g.options.filter((o) => o.available !== false && (o.removesAllergens ?? []).includes("milk") && !(o.allergens ?? []).includes("milk"));
    if (swaps.length) return swaps.map((o) => o.name[lang]);
  }
  return [];
}

// Filters: { categoryId, kind: drinks|food, diet[], allergenFree[], maxCal, temp, caffeine: some|none, text }.
// "Under N calories" passes if ANY size qualifies, and the result says which sizes.
export function filterItems(menu, f = {}, live = {}, now = new Date()) {
  const out = [];
  for (const it of menu.items) {
    const state = itemState(it, live, now);
    if (state === "hidden") continue;
    if (f.categoryId && it.categoryId !== f.categoryId) continue;
    if (f.kind === "drinks" && !isDrink(menu, it)) continue;
    if (f.kind === "food" && isDrink(menu, it)) continue;
    if ((f.diet ?? []).some((d) => !it.dietary.includes(d))) continue;
    if ((f.allergenFree ?? []).some((a) => it.allergens.includes(a) || (it.mayContain ?? []).includes(a))) continue;
    if (f.temp && !(it.temperature ?? []).includes(f.temp)) continue;
    if (f.caffeine === "none" && it.sizes.some((s) => (s.caffeineMg ?? 0) > 0)) continue;
    if (f.caffeine === "some" && !it.sizes.some((s) => (s.caffeineMg ?? 0) > 0)) continue;
    if (f.text) {
      const hay = norm([it.name.en, it.name.es, it.description.en, it.description.es,
        menu.categories.find((c) => c.id === it.categoryId)?.name.en, menu.categories.find((c) => c.id === it.categoryId)?.name.es].join(" "));
      if (!f.text.split(" ").every((w) => hay.includes(w))) continue;
    }
    const sizes = it.sizes.filter((s) => f.maxCal == null || s.calories <= f.maxCal);
    if (!sizes.length) continue;
    out.push({ item: it, state, sizes });
  }
  return out;
}

// ---------- item-level diff (console review) ----------
export function itemDiff(before, after, lang = "en") {
  const lines = [];
  const b = new Map(before.items.map((i) => [i.id, i])), a = new Map(after.items.map((i) => [i.id, i]));
  const brief = (i) => `${i.name[lang]} ${priceRange(i, lang)} · ${calorieLabel(i, lang)}`;
  for (const [id, i] of a) if (!b.has(id)) lines.push({ kind: "add", text: `+ ${brief(i)}` });
  for (const [id, i] of b) if (!a.has(id)) lines.push({ kind: "remove", text: `− ${brief(i)}` });
  for (const [id, i] of a) {
    const old = b.get(id);
    if (!old || JSON.stringify(old) === JSON.stringify(i)) continue;
    const changes = [];
    for (const s of i.sizes) {
      const os = old.sizes.find((x) => x.id === s.id);
      if (!os) { changes.push(`new size ${s.label[lang]} ${formatPrice(s.price, lang)}`); continue; }
      if (os.price !== s.price) changes.push(`${s.label[lang]} ${formatPrice(os.price, lang)} → ${formatPrice(s.price, lang)}`);
      if (os.calories !== s.calories) changes.push(`${s.label[lang]} ${os.calories} → ${s.calories} Cal`);
    }
    for (const k of ["name", "description", "allergens", "mayContain", "dietary", "availability", "photo", "nutritionSource", "modifierGroupIds", "tags", "temperature"]) {
      if (JSON.stringify(old[k]) !== JSON.stringify(i[k])) changes.push(`${k} changed`);
    }
    lines.push({ kind: "change", text: `~ ${i.name[lang]}: ${changes.join("; ") || "details changed"}` });
  }
  if (JSON.stringify(before.modifierGroups) !== JSON.stringify(after.modifierGroups)) lines.push({ kind: "change", text: "~ modifier options changed" });
  if (JSON.stringify(before.categories) !== JSON.stringify(after.categories)) lines.push({ kind: "change", text: "~ categories changed" });
  return lines;
}

// Small line diff for the raw JSON view (LCS on lines; fine for a ~50 KB menu).
export function lineDiff(aText, bText, context = 2) {
  const a = aText.split("\n"), b = bText.split("\n");
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
  const dp = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = [];
  let i = 0, j = 0;
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) { ops.push([" ", A[i]]); i++; j++; }
    else if (i < A.length && (j >= B.length || dp[i + 1][j] >= dp[i][j + 1])) { ops.push(["-", A[i]]); i++; }
    else { ops.push(["+", B[j]]); j++; }
  }
  const all = [...a.slice(Math.max(0, pre - context), pre).map((l) => [" ", l]), ...ops, ...b.slice(b.length - suf, b.length - suf + context).map((l) => [" ", l])];
  // collapse long unchanged runs
  const out = [];
  for (let k = 0; k < all.length; k++) {
    const near = all.slice(Math.max(0, k - context), k + context + 1).some(([m]) => m !== " ");
    if (all[k][0] !== " " || near) out.push(`${all[k][0]} ${all[k][1]}`);
    else if (out[out.length - 1] !== "…") out.push("…");
  }
  return out.join("\n");
}
