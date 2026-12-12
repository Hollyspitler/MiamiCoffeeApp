// Pure logic for the class-demo and owner-growth pages: allergy ticket code, staff quiz, menu health score. No DOM, no network.
import { AVOIDABLE, fdaRound } from "./menu-core.js";

// ---------- Allergy ticket: the 25 avoidable ids as a bit mask, written as 5 base-32 characters (no I, L, O, U) ----------
const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
// 25 ids fit in the old 5-character code; the newer ids need 8 characters (40 bits). Old tickets still decode, and a list of only
// the original 25 still makes a 5-character code. Order of AVOIDABLE never changes: new ids are only ever added at the end.
export function encodeAvoid(ids) {
  let n = 0n;
  AVOIDABLE.forEach((id, i) => { if (ids.includes(id)) n |= 1n << BigInt(i); });
  const len = n < 1n << 25n ? 5 : 8;
  let out = "";
  for (let k = len - 1; k >= 0; k--) out += B32[Number((n >> BigInt(k * 5)) & 31n)];
  return out;
}
export function decodeAvoid(code) {
  const c = String(code ?? "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1");
  if (!/^(?:[0-9A-HJKMNP-TV-Z]{5}|[0-9A-HJKMNP-TV-Z]{8})$/.test(c)) return null;
  let n = 0n;
  for (const ch of c) n = n * 32n + BigInt(B32.indexOf(ch));
  if (n >= 1n << BigInt(AVOIDABLE.length)) return null;
  return AVOIDABLE.filter((_, i) => (n >> BigInt(i)) & 1n);
}
export const ticketUrl = (origin, ids) => `${origin}/#ticket/${encodeAvoid(ids)}`;

// ---------- Staff quiz (scores stay on the device) ----------
// Each question: q, options, answer index, why. Three languages. These are training prompts, not legal or medical advice.
export const QUIZ = [
  { q: { en: "A guest says they are allergic to peanuts and asks 'is the cookie okay for me?'", es: "Un cliente dice que es alérgico al maní y pregunta '¿la galleta está bien para mí?'", ht: "Yon kliyan di li alèji ak pistach epi li mande 'èske bonbon an bon pou mwen?'" },
    o: { en: ["Say yes, it has no nuts in the name", "Read the listed allergens and ask the kitchen about the label and shared equipment", "Say it is probably fine"], es: ["Decir que sí, no tiene nueces en el nombre", "Leer los alérgenos listados y preguntar a la cocina por la etiqueta y el equipo compartido", "Decir que probablemente está bien"], ht: ["Di wi, pa gen nwa nan non an", "Li alèjèn yo ki make yo epi mande kizin nan sou etikèt la ak ekipman pataje", "Di li pwobableman bon"] }, a: 1,
    why: { en: "Never guess or promise. Check the listed allergens and the real label, and say what you do not know.", es: "Nunca adivines ni prometas. Revisa los alérgenos listados y la etiqueta real, y di lo que no sabes.", ht: "Pa devine ni pwomèt. Verifye alèjèn yo make yo ak vrè etikèt la, epi di sa ou pa konnen." } },
  { q: { en: "Which are among the nine major allergens in this menu?", es: "¿Cuáles están entre los nueve alérgenos principales de este menú?", ht: "Kilès ki nan nèf gwo alèjèn meni sa a?" },
    o: { en: ["Milk, eggs, sesame", "Cinnamon, honey, banana", "Sugar, salt, vanilla"], es: ["Leche, huevos, ajonjolí", "Canela, miel, plátano", "Azúcar, sal, vainilla"], ht: ["Lèt, ze, sezam", "Kanèl, myèl, fig", "Sik, sèl, vany"] }, a: 0,
    why: { en: "The nine are milk, eggs, fish, shellfish, tree nuts, peanuts, wheat, soybeans and sesame. The others are listed as sensitivities.", es: "Los nueve son leche, huevos, pescado, mariscos, frutos secos, maní, trigo, soja y ajonjolí. Los demás se listan como sensibilidades.", ht: "Nèf yo se lèt, ze, pwason, fwidmè, nwa, pistach, ble, soya ak sezam. Lòt yo make kòm sansibilite." } },
  { q: { en: "A guest asks for oat milk instead of dairy. What do you check?", es: "Un cliente pide leche de avena en lugar de lácteo. ¿Qué revisas?", ht: "Yon kliyan mande lèt avwan olye lèt bèt. Kisa ou verifye?" },
    o: { en: ["Nothing, oat milk is plant-based", "The current label for that brand and the shared steam wand", "Only the price"], es: ["Nada, la avena es vegetal", "La etiqueta actual de esa marca y la varilla de vapor compartida", "Solo el precio"], ht: ["Anyen, avwan se plant", "Etikèt aktyèl mak sa a ak tiyo vapè pataje a", "Sèlman pri a"] }, a: 1,
    why: { en: "Brands change ingredients. The menu shows the swap, and staff confirm the label and shared equipment.", es: "Las marcas cambian ingredientes. El menú muestra el cambio y el personal confirma la etiqueta y el equipo compartido.", ht: "Mak yo chanje engredyan. Meni an montre chanjman an, epi anplwaye yo konfime etikèt la ak ekipman pataje." } },
  { q: { en: "An item says 'not yet reviewed by the owner. Ask staff.' What do you do?", es: "Un artículo dice 'aún no revisado por el dueño. Pregunta al personal.' ¿Qué haces?", ht: "Yon atik di 'pa ankò revize pa mèt la. Mande anplwaye.' Kisa ou fè?" },
    o: { en: ["Tell the guest it is fine", "Check the recipe and label with the kitchen, then tell the guest what you found", "Hide the warning"], es: ["Decir que está bien", "Revisar receta y etiqueta con la cocina y decir al cliente lo que encontraste", "Ocultar la advertencia"], ht: ["Di kliyan an li bon", "Verifye resèt ak etikèt ak kizin nan, epi di kliyan an sa ou jwenn", "Kache avètisman an"] }, a: 1,
    why: { en: "Unreviewed means a person has not confirmed it yet. Be honest and check.", es: "Sin revisar significa que una persona aún no lo confirmó. Sé honesto y verifica.", ht: "Pa revize vle di yon moun poko konfime li. Di verite a epi verifye." } },
  { q: { en: "A guest has a serious reaction. What comes first?", es: "Un cliente tiene una reacción grave. ¿Qué va primero?", ht: "Yon kliyan gen yon reyaksyon grav. Kisa ki vini anvan?" },
    o: { en: ["Finish the order", "Call 911 and follow your shop's emergency plan", "Look up the recipe"], es: ["Terminar el pedido", "Llamar al 911 y seguir el plan de emergencia del local", "Buscar la receta"], ht: ["Fini kòmand lan", "Rele 911 epi swiv plan ijans boutik la", "Chèche resèt la"] }, a: 1,
    why: { en: "Emergencies come first. Your owner and a trainer set the real plan.", es: "Las emergencias van primero. Tu dueño y un instructor definen el plan real.", ht: "Ijans yo vini anvan. Mèt ou ak yon fòmatè fikse vrè plan an." } },
];
export const CHECKLIST = {
  en: ["Wash hands and change gloves before an allergy order", "Clean the counter, tools and steam wand", "Use clean, labeled pitchers and utensils", "Check the ticket code or the guest's list in words", "Read the item's allergens and the swap's note out loud", "Say what you do not know and ask the kitchen", "Hand the order over by name, not left at the counter"],
  es: ["Lavar manos y cambiar guantes antes de un pedido con alergia", "Limpiar mostrador, herramientas y varilla de vapor", "Usar jarras y utensilios limpios y etiquetados", "Revisar el código del ticket o la lista del cliente en palabras", "Leer en voz alta los alérgenos del artículo y la nota del cambio", "Decir lo que no sabes y preguntar a la cocina", "Entregar el pedido por nombre, no dejarlo en el mostrador"],
  ht: ["Lave men epi chanje gan anvan yon kòmand alèji", "Netwaye kontwa, zouti ak tiyo vapè a", "Sèvi ak po ak zouti pwòp ki gen etikèt", "Verifye kòd tikè a oswa lis kliyan an an mo", "Li byen fò alèjèn atik la ak nòt chanjman an", "Di sa ou pa konnen epi mande kizin nan", "Bay kòmand lan pa non, pa kite l sou kontwa a"],
};
export function scoreQuiz(answers) { return QUIZ.reduce((n, q, i) => n + (answers[i] === q.a ? 1 : 0), 0); }

// ---------- Menu health score (on this device only) ----------
// Row: { name, allergens: string|null (null/"" = not listed; "none" counts as listed), calories: number|null, languages: 1-3, reviewed: "YYYY-MM-DD"|null }
export function parseRows(text) {
  return String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 25).map((line) => {
    const [name = "", allergens = "", cal = "", langs = "", reviewed = ""] = line.split("|").map((x) => x.trim());
    const calories = cal === "" ? null : Number(cal);
    const languages = langs === "" ? 1 : Math.min(3, Math.max(1, langs.split(/[,\s/]+/).filter(Boolean).length || Number(langs) || 1));
    return { name: name.slice(0, 60), allergens: allergens || null, calories: Number.isFinite(calories) ? calories : null, languages, reviewed: /^\d{4}-\d{2}-\d{2}$/.test(reviewed) ? reviewed : null };
  }).filter((r) => r.name);
}
const DAY = 86_400_000;
export function healthScore(rows, now = new Date()) {
  const checks = { allergens: 0, calories: 0, languages: 0, reviewed: 0 };
  const tips = new Set();
  for (const r of rows) {
    if (r.allergens) checks.allergens++; else tips.add("allergens");
    if (r.calories != null && Number.isInteger(r.calories) && r.calories >= 0 && fdaRound(r.calories) === r.calories) checks.calories++; else tips.add("calories");
    checks.languages += r.languages >= 3 ? 1 : r.languages === 2 ? 0.75 : 0; if (r.languages < 3) tips.add("languages");
    if (r.reviewed && now - new Date(`${r.reviewed}T12:00:00Z`) <= 365 * DAY) checks.reviewed++; else tips.add("reviewed");
  }
  const n = rows.length || 1;
  const parts = Object.fromEntries(Object.entries(checks).map(([k, v]) => [k, Math.round((v / n) * 100)]));
  const score = rows.length ? Math.round((parts.allergens + parts.calories + parts.languages + parts.reviewed) / 4) : 0;
  return { score, parts, tips: [...tips], count: rows.length };
}
export const SAMPLES = {
  weak: "Cafe latte | | 190 | en |\nCroissant | | 287 | en |\nBlueberry muffin | wheat, eggs, milk | 411 | en | 2023-01-10\nIced tea | | | en |\nCortadito | milk | 120 | en,es |\nEmpanada | wheat | 330 | en |\nGuava pastry | wheat, milk | 310 | en,es | 2024-02-01\nChocolate chip cookie | | 280 | en |\nOrange juice | none | 110 | en |\nBanana bread | | 380 | en |",
  good: "Cafe latte | milk | 190 | en,es,ht | 2026-12-01\nCroissant | wheat, milk, eggs | 290 | en,es,ht | 2026-12-01\nBlueberry muffin | wheat, eggs, milk | 410 | en,es,ht | 2026-12-01\nIced tea | none | 0 | en,es,ht | 2026-12-01\nCortadito | milk | 120 | en,es,ht | 2026-12-01\nEmpanada | wheat | 330 | en,es,ht | 2026-12-01\nGuava pastry | wheat, milk | 310 | en,es,ht | 2026-12-01\nChocolate chip cookie | wheat, milk, eggs, soybeans | 280 | en,es,ht | 2026-12-01\nOrange juice | none | 110 | en,es,ht | 2026-12-01\nBanana bread | wheat, eggs, milk | 380 | en,es,ht | 2026-12-01",
};
