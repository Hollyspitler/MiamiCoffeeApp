// Minimal app logic for the test fixture: render item cards from /data/menu.json with prices, FDA
// calorie formats, allergens in words and a sold-out badge from /api/availability; filters; EN/ES.
// Everything goes in with textContent, never innerHTML.
const $ = (id) => document.getElementById(id);
const T = {
  en: { title: "Miami Coffee Co. menu", lang: "Español", filters: "Filters", menu: "Menu", df: "Dairy-free", u200: "Under 200 Cal",
        contains: "Contains", may: "May contain", none: "No major allergens in the recipe", sold: "Sold out today", items: (n) => (n === 1 ? "1 item" : `${n} items`),
        tax: "Prices don't include sales tax (7% in Miami-Dade).", cal: "2,000 calories a day is used for general nutrition advice, but calorie needs vary." },
  es: { title: "Menú de Miami Coffee Co.", lang: "English", filters: "Filtros", menu: "Menú", df: "Sin lácteos", u200: "Menos de 200 Cal",
        contains: "Contiene", may: "Puede contener", none: "Sin alérgenos principales en la receta", sold: "Agotado hoy", items: (n) => (n === 1 ? "1 producto" : `${n} productos`),
        tax: "Los precios no incluyen el impuesto sobre las ventas (7% en Miami-Dade).", cal: "Se usan 2,000 calorías al día como guía general de nutrición, pero las necesidades calóricas varían." },
};
const ALLERGEN = {
  en: { milk: "milk", eggs: "eggs", wheat: "wheat", "tree-nuts": "tree nuts", sesame: "sesame", peanuts: "peanuts", soybeans: "soy", fish: "fish", "crustacean-shellfish": "shellfish" },
  es: { milk: "leche", eggs: "huevo", wheat: "trigo", "tree-nuts": "frutos secos", sesame: "ajonjolí", peanuts: "maní", soybeans: "soya", fish: "pescado", "crustacean-shellfish": "mariscos" },
};
let lang = "en", menu, soldOut = {};

const calText = (it) => {
  const c = it.sizes.map((s) => s.calories);
  const t = c.length === 1 ? `${c[0]}` : c.length === 2 ? `${c[0]}/${c[1]}` : `${Math.min(...c)}-${Math.max(...c)}`;
  return `${t} Cal${it.nutritionSource.status === "estimated" ? " (est.)" : ""}`;
};
const money = (n) => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" }).format(n);

function render() {
  const t = T[lang];
  document.documentElement.lang = lang;
  $("title").textContent = t.title; $("lang").textContent = t.lang; $("lang").lang = lang === "en" ? "es" : "en";
  $("filters-h").textContent = t.filters; $("menu-h").textContent = t.menu;
  $("l-dairy-free").textContent = t.df; $("l-under-200").textContent = t.u200;
  $("tax").textContent = t.tax; $("cal-note").textContent = t.cal;
  const df = $("f-dairy-free").checked, u200 = $("f-under-200").checked;
  // "Under 200 Cal" matches when ANY size qualifies (docs/01 search semantics).
  const items = menu.items.filter((it) => (!df || it.dietary.includes("dairy-free")) && (!u200 || it.sizes.some((s) => s.calories < 200)));
  $("menu-list").replaceChildren(...items.map((it) => {
    const li = document.createElement("li"); li.className = "card"; li.dataset.id = it.id;
    const h = document.createElement("h3"); h.textContent = it.name[lang];
    const p = document.createElement("p"); p.className = "meta";
    p.textContent = `${it.sizes.map((s) => `${s.label[lang]} ${money(s.price)}`).join(" · ")} · ${calText(it)}`;
    const a = document.createElement("p");
    const w = ALLERGEN[lang];
    a.textContent = it.allergens.length ? `${t.contains}: ${it.allergens.map((x) => w[x]).join(", ")}.` : `${t.none}.`;
    if (it.mayContain?.length) a.textContent += ` ${t.may}: ${it.mayContain.map((x) => w[x]).join(", ")}.`;
    li.append(h, p, a);
    const out = soldOut[it.id]?.soldOut ?? it.availability.status === "sold-out";
    if (out) { const s = document.createElement("p"); s.className = "soldout"; s.textContent = t.sold; li.append(s); }
    return li;
  }));
  $("count").textContent = t.items(items.length);
}

async function load() {
  menu = await (await fetch("/data/menu.json")).json();
  render();
  try {
    const res = await fetch("/api/availability");
    if (!res.ok) throw new Error(String(res.status));
    soldOut = (await res.json()).items ?? {};
  } catch { /* keep menu.json status; never show an error to customers */ }
  render();
  document.body.dataset.ready = "true";
}
$("lang").addEventListener("click", () => { lang = lang === "en" ? "es" : "en"; render(); });
$("f-dairy-free").addEventListener("change", render);
$("f-under-200").addEventListener("change", render);
load();
