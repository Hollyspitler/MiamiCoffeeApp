// Customer concierge ("Ask us"). Runs on the phone, with no AI call and no network: it answers ONLY from the
// approved menu (/data/menu.json) and shop details, so it can't invent an ingredient. Rules (customer-concierge,
// food-labeling-compliance):
//   1. Never say "safe", "allergen-free", "X-free" or "guarantee" (any language). Every reply passes guardReply().
//   2. A severe allergy (anaphylaxis, EpiPen, celiac, "severe"...) goes to staff, with the allergy card.
//   3. Facts only: what the recipe contains, what may contain, which options add or leave out an allergen.
//   4. Anything else (prompts, jokes, "ignore your rules") gets the same short "I can only answer from the menu".
import { AVOIDABLE, itemHas, norm, t, itemText, allergyCheck, swapNames, groupsById, priceRange, calorieLabel, hasForbiddenClaim, itemState } from "./menu-core.js";

const SEVERE = /\b(severe|severely|anaphyla\w*|epi-?pens?|epinephrine|auvi-?q|life[- ]threatening|deadly|fatal|die|dying|hospital\w*|celiac|coeliac|very allergic|grave|severa|severo|anafila\w*|celiac[oa]|mortal|muy alergic[oa]|anafilaksi|grav|ka mouri|lopital)\b/;
const WORDS = {
  milk: /\b(milk|dairy|lactose|cheese|cream|butter|leche|lacteos?|queso|crema|let|fwomaj)\b/,
  eggs: /\b(eggs?|huevos?|ze)\b/,
  fish: /\b(fish|pescados?|pwason)\b/,
  "crustacean-shellfish": /\b(shellfish|shrimp|crab|lobster|crustaceans?|mariscos?|camarone?s?|cangrejo|langosta|kristase|fwidme|fwi de me|chevret|kribich|oma)\b/,
  "tree-nuts": /\b(tree ?nuts?|nuts?|almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamias?|frutos secos|nuez|nueces|almendras?|nwa|zanmann)\b/,
  peanuts: /\b(peanuts?|nuts?|mani|cacahuates?|pistach|manba)\b/,
  wheat: /\b(wheat|flour|trigo|harina|ble|farin)\b/,
  soybeans: /\b(soy|soya|soja|soybeans?)\b/,
  sesame: /\b(sesame|ajonjoli|sesamo|wowoli)\b/,
  // Second group ("Other ingredients and sensitivities"). Words only: "oats" is left out on purpose so the
  // "overnight oats" item name never reads as a gluten question.
  gluten: /\b(gluten|barley|rye|cebada|centeno|gliten|celiac diet)\b/,
  coconut: /\b(coconuts?|coco|kokoye)\b/,
  oats: /\b(oat allergy|allergic to oats?|without oats?|no oats?|avoid oats?|avena|avwan)\b/,
  "pea-protein": /\b(pea protein|pea|guisantes?|proteina de guisante|pwa)\b/,
  legumes: /\b(legumes?|pulses?|chickpeas?|lentils?|beans?|legumbres?|garbanzos?|lentejas?|frijoles|lejum|lantiy)\b/,
  molluscs: /\b(molluscs?|mollusks?|clams?|mussels?|oysters?|squid|scallops?|moluscos?|almejas?|mejillones|ostras?|molisk)\b/,
  mango: /\b(mango|mangos)\b/,
  pineapple: /\b(pineapples?|pina|anana)\b/,
  citrus: /\b(citrus|oranges?|lemons?|limes?|grapefruit|citricos?|naranja|limon|zoranj|sitwon|sitrik)\b/,
  kiwi: /\b(kiwis?)\b/,
  "stone-fruits": /\b(stone fruits?|frutas? de hueso|fwi nwayo|peach(?:es)?|cherr(?:y|ies)|apricots?|plums?|durazno|cereza|albaricoque|ciruela|pech|seriz|abriko)\b/,
  apple: /\b(apples?|manzanas?|pom)\b/,
  garlic: /\b(garlic|ajo|lay)\b/,
  onion: /\b(onions?|cebolla|zonyon)\b/,
  "food-dyes": /\b(food dyes?|artificial colou?rs?|artificial dyes?|red 40|colorantes?|koloran)\b/,
  aspartame: /\b(aspartame|aspartamo|aspartam|phenylalanine|pku|fenilalanina)\b/,
  "sugar-alcohols": /\b(sugar alcohols?|sorbitol|xylitol|erythritol|maltitol|alcoholes? de azucar|alkol sik)\b/,
  corn: /\b(corn|maize|maiz|mayi)\b/,
  sulfites: /\b(sulfites?|sulphites?|sulfitos?|sulfit)\b/,
  mustard: /\b(mustard|mostaza|moutad)\b/,
  celery: /\b(celery|apio|seleri)\b/,
  lupin: /\b(lupins?|lupines?|altramu(?:z|ces)|lipen)\b/,
  cocoa: /\b(cocoa|cacao|chocolate|chocolat|chokola|kakao)\b/,
  cinnamon: /\b(cinnamon|canela|kanel)\b/,
  caffeine: /\b(caffeine|caffeinated|decaf|cafeina|cafeinad[oa]|kafeyin)\b/,
  alcohol: /\b(alcohol|alcoholic|liquor|alkol)\b/,
  gelatin: /\b(gelatin|gelatine|gelatina|jelatin)\b/,
  honey: /\b(honey|miel|siwo myel)\b/,
  banana: /\b(bananas?|platanos?|banann)\b/,
  avocado: /\b(avocados?|aguacates?|zaboka)\b/,
  strawberry: /\b(strawberr(?:y|ies)|fresas?|frez)\b/,
};
const HOURS = /\b(hours?|open|close[sd]?|horario|abren|cierran|abierto|le|louvri|femen)\b/;

const S = {
  en: {
    hi: "Hi! I answer from our menu only. Ask about an item or an allergen, like “Does the cortadito have milk?” or “What can I have without tree nuts?”",
    severe: "Because your allergy is severe, please talk to a staff member before you order. Show them your allergy card. I can tell you what our recipes list, but only staff can check how your food is made today.",
    fallback: "I can only answer questions about our menu, from the menu itself. For anything else, please ask our staff.",
    recipeHas: (n, a) => `${n}: the recipe contains ${a}.`, recipeNot: (n, a, many) => `${n}: ${a} ${many ? "are" : "is"} not in the recipe as listed.`,
    noneListed: (n) => `${n}: no major allergens are listed in the recipe.`, recipeList: (n, a) => `${n}: the recipe lists ${a}.`,
    swap: (o, a) => `Choose ${o} to leave out ${a}.`, adds: (o, a) => `${o} adds ${a}.`, optMay: (o, a) => `${o} may contain ${a}. Ask staff.`,
    other: (a) => `Other ingredients in the recipe: ${a}.`, otherMay: (a) => `Other ingredients that may be in it: ${a}. Ask staff.`, may: (a) => `It may contain ${a} from shared equipment. Ask staff before ordering.`,
    reviewed: (d) => `Allergens reviewed ${d} by the owner.`, notReviewed: "The owner hasn't reviewed this item's allergens yet. Please ask staff.",
    tell: "We share one kitchen. Please tell staff about your allergy before you order.",
    listHead: (a) => `In our recipes as listed, these don't contain ${a}:`, listSwap: (n, o) => `${n} (choose ${o})`, listAsk: "Ask staff first (may contain):",
    noneFound: (a) => `Every item on today's menu lists ${a} or may contain it. Please ask our staff.`,
    price: (n, p, c) => `${n}: ${p} · ${c}. Prices don't include sales tax (7% in Miami-Dade).`,
    hours: (h) => `Our hours: ${h}.`, or: " or ", and: " and ", soldOut: "It's sold out today.",
  },
  es: {
    hi: "¡Hola! Respondo solo con nuestro menú. Pregunte por un producto o un alérgeno, por ejemplo “¿El cortadito tiene leche?” o “¿Qué puedo comer sin frutos secos?”",
    severe: "Como su alergia es grave, por favor hable con alguien del personal antes de ordenar. Muéstrele su tarjeta de alergia. Puedo decirle lo que indican nuestras recetas, pero solo el personal puede revisar cómo se prepara su comida hoy.",
    fallback: "Solo puedo responder preguntas sobre nuestro menú, con la información del menú. Para todo lo demás, pregunte a nuestro personal.",
    recipeHas: (n, a) => `${n}: la receta contiene ${a}.`, recipeNot: (n, a) => `${n}: la receta, tal como está, no lleva ${a}.`,
    noneListed: (n) => `${n}: la receta no indica alérgenos principales.`, recipeList: (n, a) => `${n}: la receta indica ${a}.`,
    swap: (o, a) => `Elija ${o} para dejar fuera ${a}.`, adds: (o, a) => `${o} agrega ${a}.`, optMay: (o, a) => `${o} puede contener ${a}. Pregunte al personal.`,
    other: (a) => `Otros ingredientes en la receta: ${a}.`, otherMay: (a) => `Otros ingredientes que podría tener: ${a}. Pregunte al personal.`, may: (a) => `Puede contener ${a} por equipo compartido. Pregunte al personal antes de ordenar.`,
    reviewed: (d) => `Alérgenos revisados el ${d} por el dueño.`, notReviewed: "El dueño aún no ha revisado los alérgenos de este producto. Pregunte al personal.",
    tell: "Compartimos una sola cocina. Avise al personal de su alergia antes de ordenar.",
    listHead: (a) => `En nuestras recetas, tal como están, estos no llevan ${a}:`, listSwap: (n, o) => `${n} (elija ${o})`, listAsk: "Pregunte primero al personal (puede contener):",
    noneFound: (a) => `Todos los productos de hoy llevan ${a} o pueden contenerlo. Pregunte a nuestro personal.`,
    price: (n, p, c) => `${n}: ${p} · ${c}. Los precios no incluyen el impuesto de ventas (7% en Miami-Dade).`,
    hours: (h) => `Nuestro horario: ${h}.`, or: " o ", and: " y ", soldOut: "Hoy está agotado.",
  },
  ht: {
    hi: "Bonjou! Mwen reponn sèlman ak meni nou. Poze kesyon sou yon atik oswa yon alèjèn, tankou “Èske kortadito a gen lèt?” oswa “Kisa mwen ka pran san nwa?”",
    severe: "Paske alèji ou grav, tanpri pale ak yon anplwaye anvan ou kòmande. Montre yo kat alèji ou. Mwen ka di ou sa resèt nou yo genyen, men se anplwaye yo sèlman ki ka verifye kijan yo fè manje ou jodi a.",
    fallback: "Mwen ka reponn sèlman kesyon sou meni nou, ak enfòmasyon meni an. Pou lòt bagay, tanpri mande anplwaye nou yo.",
    recipeHas: (n, a) => `${n}: resèt la genyen ${a}.`, recipeNot: (n, a) => `${n}: resèt la, jan li ekri a, pa gen ${a}.`,
    noneListed: (n) => `${n}: resèt la pa montre okenn gwo alèjèn.`, recipeList: (n, a) => `${n}: resèt la montre ${a}.`,
    swap: (o, a) => `Chwazi ${o} pou retire ${a}.`, adds: (o, a) => `${o} ajoute ${a}.`, optMay: (o, a) => `${o} ka genyen ${a}. Mande anplwaye a.`,
    other: (a) => `Lòt engredyan nan resèt la: ${a}.`, otherMay: (a) => `Lòt engredyan ki ka ladan l: ${a}. Mande anplwaye a.`, may: (a) => `Li ka genyen ${a} akoz ekipman nou pataje. Mande anplwaye a anvan ou kòmande.`,
    reviewed: (d) => `Mèt la revize alèjèn yo ${d}.`, notReviewed: "Mèt la poko revize alèjèn atik sa a. Tanpri mande anplwaye a.",
    tell: "Nou pataje yon sèl kizin. Tanpri di anplwaye a ou gen alèji anvan ou kòmande.",
    listHead: (a) => `Nan resèt nou yo, jan yo ekri a, sa yo pa gen ${a}:`, listSwap: (n, o) => `${n} (chwazi ${o})`, listAsk: "Mande anplwaye a anvan (ka genyen):",
    noneFound: (a) => `Tout atik jodi a genyen ${a} oswa ka genyen l. Tanpri mande anplwaye nou yo.`,
    price: (n, p, c) => `${n}: ${p} · ${c}. Pri yo pa gen taks sou lavant (7% nan Miami-Dade).`,
    hours: (h) => `Lè nou louvri: ${h}.`, or: " oswa ", and: " ak ", soldOut: "Li fini pou jodi a.",
  },
};
export const conciergeStrings = (lang) => S[lang] ?? S.en;

// Item names without claims in brackets, e.g. "Almond-orange muffin (gluten-free)" → "Almond-orange muffin".
const nameOf = (it, lang) => itemText(it.name, lang).replace(/\s*\([^)]*(?:free|sin |san )[^)]*\)/gi, "").trim();
const list = (xs, lang, joiner = "and") => {
  const s = conciergeStrings(lang);
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")}${s[joiner]}${xs.at(-1)}`;
};
const allergenWords = (ids, lang) => list(ids.map((a) => t(lang).allergens[a] ?? a), lang);

export function detectAllergens(text) {
  const q = ` ${norm(text)} `;
  return AVOIDABLE.filter((a) => WORDS[a].test(q));
}
export const isSevere = (text) => SEVERE.test(` ${norm(text)} `);

// Best item match: the longest item name (EN or ES) found in the question.
export function findItem(menu, text) {
  const key = (x) => norm(x).replace(/[^\p{L}\p{N}]+/gu, " ").replace(/k/g, "c").trim(); // "kortadito" (Kreyòl) = "cortadito"
  const q = ` ${key(text)} `;
  let best = null, bestLen = 0;
  for (const it of menu.items) {
    for (const name of [it.name.en, it.name.es]) {
      const n = key(name);
      if (n.length > bestLen && q.includes(` ${n} `)) { best = it; bestLen = n.length; }
    }
  }
  return best;
}

function stripItemName(text, it) {
  let q = ` ${norm(text)} `;
  for (const name of [it.name.en, it.name.es]) q = q.split(norm(name).replace(/\s*\([^)]*\)/g, "")).join(" ");
  return q;
}

// Never let a reply through that makes a safety claim. If a template ever does, answer with the fixed fallback.
export function guardReply(reply, lang = "en") {
  if (!hasForbiddenClaim(reply.text)) return reply;
  return { ...reply, text: conciergeStrings(lang).fallback, guarded: true, items: [] };
}

function itemFacts(menu, it, avoid, lang) {
  const s = conciergeStrings(lang), name = nameOf(it, lang), lines = [];
  const asked = avoid.length ? avoid : null;
  if (asked) {
    const has = itemHas(it).filter((a) => asked.includes(a));
    const not = asked.filter((a) => !itemHas(it).includes(a));
    if (has.length) lines.push(s.recipeHas(name, allergenWords(has, lang)));
    if (not.length) lines.push(s.recipeNot(name, allergenWords(not, lang), not.length > 1));
    const chk = allergyCheck(menu, it, asked);
    for (const sw of chk.swaps) {
      const names = swapNames(menu, sw, lang);
      if (names.length) lines.push(s.swap(list(names, lang, "or"), allergenWords(has.length ? has : asked, lang)));
    }
    const groups = groupsById(menu);
    for (const o of chk.avoidOptions) lines.push(s.adds(itemText(groups.get(o.groupId)?.options.find((x) => x.id === o.optionId)?.name, lang), allergenWords(o.allergens, lang)));
    for (const o of chk.askOptions) lines.push(s.optMay(itemText(groups.get(o.groupId)?.options.find((x) => x.id === o.optionId)?.name, lang), allergenWords(o.allergens, lang)));
    if (chk.mayContain.length) lines.push(s.may(allergenWords(chk.mayContain, lang)));
  } else {
    lines.push(it.allergens.length ? s.recipeList(name, allergenWords(it.allergens, lang)) : s.noneListed(name));
    if (it.mayContain?.length) lines.push(s.may(allergenWords(it.mayContain, lang)));
    if (it.sensitivities?.length) lines.push(s.other(allergenWords(it.sensitivities, lang)));
    if (it.mayContainSensitivities?.length) lines.push(s.otherMay(allergenWords(it.mayContainSensitivities, lang)));
  }
  lines.push(it.allergensReviewed ? s.reviewed(it.allergensReviewed.date) : s.notReviewed);
  return lines;
}

// answer(menu, question, { lang, avoid: allergens saved in Allergy Safe Mode, site, live })
// → { text, items: [itemId], escalate: bool, showCard: bool, kind }
export function answer(menu, question, { lang = "en", avoid = [], site = null, live = {}, now = new Date() } = {}) {
  const s = conciergeStrings(lang);
  const q = String(question ?? "").slice(0, 500);
  const reply = (kind, text, extra = {}) => guardReply({ kind, text, items: [], escalate: false, showCard: false, ...extra }, lang);
  if (!q.trim()) return reply("hello", s.hi);
  if (isSevere(q)) return reply("severe", s.severe, { escalate: true, showCard: true });
  const it = findItem(menu, q);
  // The item's own name ("chocolate croissant", "avocado toast") must not read as an allergen question.
  const mentioned = detectAllergens(it ? stripItemName(q, it) : q);
  if (it) {
    const lines = itemFacts(menu, it, mentioned.length ? mentioned : avoid, lang);
    if (!mentioned.length && !avoid.length) lines.splice(0, 0, s.price(nameOf(it, lang), priceRange(it, lang), calorieLabel(it, lang)));
    if (itemState(it, live, now) === "sold-out") lines.push(s.soldOut);
    lines.push(s.tell);
    return reply("item", lines.join(" "), { items: [it.id] });
  }
  if (mentioned.length) {
    const ok = [], swaps = [], ask = [];
    for (const m of menu.items) {
      if (itemState(m, live, now) === "hidden") continue;
      const chk = allergyCheck(menu, m, mentioned);
      const name = nameOf(m, lang);
      if (chk.status === "ok") ok.push(name);
      else if (chk.status === "swap") swaps.push(s.listSwap(name, list(chk.swaps.flatMap((sw) => swapNames(menu, sw, lang)), lang, "or")));
      else if (chk.status === "ask") ask.push(name);
    }
    const words = allergenWords(mentioned, lang);
    if (!ok.length && !swaps.length) return reply("allergen", `${s.noneFound(words)} ${s.tell}`);
    const parts = [`${s.listHead(words)} ${[...ok, ...swaps].join(", ")}.`];
    if (ask.length) parts.push(`${s.listAsk} ${ask.join(", ")}.`);
    parts.push(s.tell);
    return reply("allergen", parts.join(" "));
  }
  if (HOURS.test(` ${norm(q)} `) && site?.hoursText) return reply("hours", s.hours(site.hoursText));
  return reply("fallback", s.fallback);
}
