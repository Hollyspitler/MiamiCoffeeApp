// ONE-TIME generator (Phase 2, 2026-12-10): expands data/menu.json from the 31-item starter to ~80 items, adds Spanish and
// Haitian Creole (draft) text to every item, category, option and special, and gives every item an original SVG illustration
// entry. After it has run, data/menu.json is the source of truth again; edit the menu through the console, not this file.
// Run: node scripts/menu-expansion.mjs   (idempotent: it rebuilds the new items from this file every time)
//
// Every price, calorie figure and allergen line below is a PLACEHOLDER the owner must confirm (docs/placeholders.md).
// Calories follow the FDA rounding rule and stay "estimated". Allergens are "not yet reviewed by the owner".
import { readFileSync, writeFileSync } from "node:fs";

const path = new URL("../data/menu.json", import.meta.url).pathname;
const menu = JSON.parse(readFileSync(path, "utf8"));
const TODAY = "2026-12-10";
const T = (en, es, ht) => ({ en, es, ...(ht ? { ht } : {}) });

// ---------- categories ----------
const catText = {
  espresso: [T("Espresso & Cuban coffee", "Espresso y café cubano", "Espresso ak kafe kiben"), 1],
  "iced-coffee": [T("Iced coffee", "Café helado", "Kafe glase"), 2],
  cold: [T("Cold brew", "Café frío (cold brew)", "Kafe frèt (cold brew)"), 3],
  frozen: [T("Frozen drinks", "Bebidas congeladas", "Bwason ki jele"), 4],
  tea: [T("Tea, matcha & chai", "Té, matcha y chai", "Te, matcha ak chai"), 5],
  refreshers: [T("Refreshers & lemonades", "Refrescos y limonadas", "Rafrechisman ak limonad"), 6],
  smoothies: [T("Smoothies & batidos", "Smoothies y batidos", "Smoothie ak batido"), 7],
  juices: [T("Fresh juices", "Jugos frescos", "Ji fre"), 8],
  chocolate: [T("Hot chocolate & kids", "Chocolate caliente y niños", "Chokola cho ak timoun"), 9],
  pastries: [T("Pastelitos & pastries", "Pastelitos y pastelería", "Pastelito ak patisri"), 10],
  cookies: [T("Cookies & galletas", "Galletas y cookies", "Bonbon ak galèt"), 11],
  donuts: [T("Donuts", "Donuts", "Donut"), 12],
  desserts: [T("Flan & sweets", "Flan y dulces", "Flan ak dous"), 13],
  breakfast: [T("Breakfast", "Desayuno", "Manje maten"), 14],
  food: [T("Savory bites", "Bocaditos salados", "Ti manje sale"), 15],
  sandwiches: [T("Sandwiches", "Sándwiches", "Sandwich"), 16],
};
const drinkCats = new Set(["espresso", "iced-coffee", "cold", "frozen", "tea", "refreshers", "smoothies", "juices", "chocolate"]);
menu.categories = Object.entries(catText).map(([id, [name, order]]) => ({ id, name, order, kind: drinkCats.has(id) ? "drinks" : "food" }));

// ---------- Haitian Creole for the starter items (DRAFT: a native speaker must review) ----------
const htOld = {
  cortadito: ["Cortadito", "Espresso espesyalite ak lèt chofe ki dousi"],
  cafecito: ["Cafecito", "Espresso ak sik bat jiskaske li fè yon ti mous dous, jan Kiben yo fè l"],
  "cafe-con-leche": ["Kafe ak lèt (café con leche)", "Espresso ak anpil lèt chofe, dousi jan yo fè l Miami"],
  "lavender-latte": ["Latte lavand ak lèt avwan", "Doub espresso, lèt avwan ak siwo lavand lakay"],
  "cold-brew": ["Cold brew kiben", "Kafe ki tranpe nan dlo frèt pandan 18 è, yon ti kras dousi"],
  "guava-pastelito": ["Pastelito gwayav ak fwomaj", "Pat fèyte ki gen gwayav ak fwomaj krèm anndan"],
  "frozen-caramel-coffee": ["Kafe jele ak karamèl", "Cold brew melanje ak lèt, sòs karamèl ak glas. Sòs karamèl la fèt ak krèm, kidonk li toujou gen lèt"],
  "frozen-mocha": ["Mocha jele", "Espresso, sòs chokola nwa, lèt ak glas, melanje byen lis. Mande lèt avwan pou l pa gen lèt bèf"],
  "frozen-vanilla-creme": ["Krèm vaniy jele", "Siwo vaniy, lèt ak glas, melanje. Pa gen kafe; ajoute yon shot espresso si ou vle"],
  "cheese-pastelito": ["Pastelito fwomaj", "Pat fèyte ki gen fwomaj krèm dous anndan"],
  "beef-pastelito": ["Pastelito vyann bèf", "Pat fèyte ak picadillo (vyann bèf mawonnen), yon ti jan dous ak sale"],
  "butter-croissant": ["Croissant bè", "Croissant dore ki fèt ak bè sèlman, kwit chak maten"],
  "chocolate-croissant": ["Croissant chokola", "Croissant bè ak de ti ba chokola nwa"],
  "vegan-banana-bread": ["Pen bannann vegan", "Pen bannann mou ki fèt ak lwil olye de bè, san ze"],
  "almond-orange-muffin": ["Muffin zamann ak zoranj", "Farin zamann, ze zoranj ak lwil oliv. Resèt la pa gen farin ble, men li kwit bò kote patisri ki gen ble, kidonk li kapab gen ble"],
  "cuban-toast": ["Tòs kiben", "Pen kiben peze ak bè; pafè pou tranpe nan kafe ak lèt"],
  "egg-cheese-cuban": ["Ze ak fwomaj sou pen kiben", "Ze brase ak fwomaj swis fondi sou pen kiben peze"],
  "avocado-toast": ["Tòs zaboka", "Zaboka kraze, sitwon vèt ak pwav chili sou pen sourdough griye"],
  "spanish-tortilla": ["Tortilla espanyòl", "Yon gwo moso omlèt pòmdetè ak zonyon, sèvi cho"],
  "yogurt-parfait": ["Parfait yogout grèk", "Yogout grèk, mango, ti frwi ak granola zamann"],
  "overnight-oats": ["Avwan tranpe", "Avwan ki tranpe nan lèt avwan ak chia, bannann ak kanèl"],
  "tropical-fruit-cup": ["Gode frwi twopikal", "Mango, anana ak papay fre ak yon ti jis sitwon vèt"],
  "ham-croqueta": ["Croqueta jambon", "Croqueta kwoustiyan ak ranpli jambon krèmè anndan"],
  "green-tea": ["Te vèt", "Te vèt prepare, lejè ak gou zèb. Cho oswa glase, san sik"],
  "black-tea": ["Te nwa", "Te nwa fò prepare. Cho oswa glase, san sik"],
  "mango-tea": ["Te mango", "Te nwa ak gou mango twopikal. Cho oswa glase, san sik"],
  "bubbly-refresher": ["Rafrechisman ak gaz", "Dlo ak gaz ak siwo frwi sou glas. Chwazi zoranj, rezen, pòm oswa frèz, oswa melanje de gou"],
  "hash-browns": ["Hash browns", "De hash brown pòmdetè dore ak kwoustiyan. Fri nan menm friti ak lòt manje"],
  "breakfast-burrito": ["Burrito manje maten", "Ze brase, fwomaj cheddar ak pòmdetè nan yon tortilla farin cho. Ajoute sosis oswa bekonn, oswa kite l ze ak fwomaj"],
  "grilled-cheese": ["Sandwich fwomaj griye", "Fwomaj cheddar ak swis fondi sou pen kiben peze. Ajoute bekonn oswa tomat pou $1 chak"],
  empanada: ["Empanada", "Empanada dore ki kwit nan fou. Chwazi picadillo vyann bèf, poulè, oswa jambon ak fwomaj"],
};
const sizeHt = { each: "Chak", "2oz": "2 oz", "4oz": "4 oz" };

// ---------- modifier groups: Kreyòl text ----------
const groupHt = {
  milk: "Lèt", "add-milk": "Ajoute lèt", extras: "Siplemantè", "frozen-milk": "Lèt", "frozen-addins": "Ajoutman",
  "hot-or-iced": "Cho oswa glase", "refresher-flavors": "Gou (melanje de)", "grilled-cheese-addons": "Ajoute sou li",
  "burrito-filling": "Ranpli", "empanada-filling": "Ranpli",
};
const optHt = {
  "whole-milk": "Lèt antye", "oat-milk": "Lèt avwan", "almond-milk": "Lèt zamann", "extra-shot": "Shot espresso siplemantè",
  "guava-cold-foam": "Mous frèt gwayav", "espresso-shot": "Shot espresso", "whipped-cream": "Krèm bat", "caramel-drizzle": "Fil karamèl",
  "chocolate-drizzle": "Fil chokola", hot: "Cho", iced: "Glase", orange: "Zoranj", grape: "Rezen", apple: "Pòm", strawberry: "Frèz",
  "add-bacon": "Bekonn", "add-tomato": "Tomat", "egg-cheese-only": "Sèlman ze ak fwomaj", sausage: "Sosis", bacon: "Bekonn",
  beef: "Picadillo vyann bèf", chicken: "Poulè", "ham-cheese": "Jambon ak fwomaj",
};
for (const g of menu.modifierGroups) {
  if (groupHt[g.id]) g.name.ht = groupHt[g.id];
  for (const o of g.options) if (optHt[o.id]) o.name.ht = optHt[o.id];
}

// ---------- items ----------
// d(): a size. [id, labelEn, labelEs, oz, price, calories, caffeineMg|null, sugarG]
const S = (id, en, es, oz, price, calories, caffeineMg, sugarG, ht) => ({
  id, label: T(en, es, ht ?? en), ...(oz ? { volumeFlOz: oz } : {}), price, calories, ...(caffeineMg != null ? { caffeineMg } : {}), ...(sugarG != null ? { sugarG } : {}),
});
const oz = (n, price, cal, caf, sugar) => S(`${n}oz`, `${n} oz`, `${n} oz`, n, price, cal, caf, sugar);
const each = (price, cal, sugar) => S("each", "Each", "Unidad", null, price, cal, null, sugar, "Chak");
const est = { status: "estimated", method: "recipe-calculation", estimatedAt: TODAY };
const MAYBAKE = ["tree-nuts", "peanuts"]; // shared bakery equipment: placeholder until the owner confirms the kitchen

const alt = (n) => T(`Illustration: ${n.en}. Real photo coming.`, `Ilustración: ${n.es}. Foto real próximamente.`, `Ilistrasyon: ${n.ht ?? n.en}. Foto reyèl la ap vini.`);
const photo = (id, name) => ({ src: `/images/menu/${id}.svg`, alt: alt(name), width: 800, height: 600, illustration: true });

// Item factory. o: { t: temperature[], sizes, a: allergens, may, sens, maySens, diet, mods, tags, seasonal }
function item(id, categoryId, name, desc, o) {
  const it = {
    id, categoryId, name: T(...name), description: T(...desc),
    ...(o.t ? { temperature: o.t } : {}),
    sizes: o.sizes, allergens: o.a ?? [],
    ...(o.may?.length ? { mayContain: o.may } : {}),
    ...(o.sens?.length ? { sensitivities: o.sens } : {}),
    ...(o.maySens?.length ? { mayContainSensitivities: o.maySens } : {}),
    dietary: o.diet ?? [],
    ...(o.mods?.length ? { modifierGroupIds: o.mods } : {}),
    ...(o.tags?.length ? { tags: o.tags } : {}),
    availability: { status: "available" },
    nutritionSource: est,
  };
  it.photo = photo(id, it.name);
  return it;
}
const VEGGIE = ["vegetarian"];
const VEGAN_FREE = ["vegan", "vegetarian", "gluten-free", "dairy-free"]; // plain fruit, tea, juice drinks with no milk or wheat
const COFFEE_SENS = ["caffeine"];

const fresh = [
  // ----- espresso -----
  item("cappuccino", "espresso", ["Cappuccino", "Capuchino", "Cappuccino"], ["Espresso under equal parts steamed milk and thick foam", "Espresso con partes iguales de leche vaporizada y espuma densa", "Espresso ak menm kantite lèt chofe ak mous epè"],
    { t: ["hot"], sizes: [oz(8, 4.5, 110, 64, 9), oz(12, 5, 150, 128, 12)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["milk", "extras"] }),
  item("latte", "espresso", ["Latte", "Latte", "Latte"], ["Double espresso with silky steamed milk", "Doble espresso con leche vaporizada sedosa", "Doub espresso ak lèt chofe swa"],
    { t: ["hot"], sizes: [oz(12, 5.25, 190, 128, 17), oz(16, 6, 250, 128, 22)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["milk", "extras"] }),
  item("americano", "espresso", ["Americano", "Americano", "Americano"], ["Espresso topped with hot water, black. Hot or iced", "Espresso con agua caliente, negro. Caliente o con hielo", "Espresso ak dlo cho, nwa. Cho oswa glase"],
    { t: ["hot", "iced"], sizes: [oz(12, 3.75, 15, 128, 0), oz(16, 4.25, 20, 128, 0)], sens: COFFEE_SENS, diet: ["vegan", "vegetarian", "gluten-free", "dairy-free"], mods: ["hot-or-iced", "extras"] }),
  // ----- iced coffee -----
  item("iced-latte", "iced-coffee", ["Iced latte", "Latte helado", "Latte glase"], ["Double espresso and cold milk over ice", "Doble espresso y leche fría con hielo", "Doub espresso ak lèt frèt sou glas"],
    { t: ["iced"], sizes: [oz(16, 5.75, 150, 128, 12), oz(24, 6.75, 220, 192, 18)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["milk", "extras"], tags: ["new"] }),
  item("iced-cafe-con-leche", "iced-coffee", ["Iced café con leche", "Café con leche helado", "Kafe ak lèt glase"], ["Sweetened espresso and milk over ice, the Miami afternoon classic", "Espresso endulzado con leche y hielo, el clásico de las tardes en Miami", "Espresso dousi ak lèt sou glas, klasik apremidi Miami"],
    { t: ["iced"], sizes: [oz(16, 5.5, 210, 128, 24), oz(24, 6.5, 310, 192, 36)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["milk", "extras"], tags: ["new", "featured"] }),
  item("iced-mocha", "iced-coffee", ["Iced mocha", "Mocha helado", "Mocha glase"], ["Espresso, dark chocolate sauce and milk over ice", "Espresso, salsa de chocolate oscuro y leche con hielo", "Espresso, sòs chokola nwa ak lèt sou glas"],
    { t: ["iced"], sizes: [oz(16, 6.25, 290, 128, 30), oz(24, 7.25, 410, 192, 42)], a: ["milk"], may: ["soybeans"], sens: ["caffeine", "cocoa"], diet: VEGGIE, mods: ["milk", "extras"] }),
  item("iced-caramel-latte", "iced-coffee", ["Iced caramel latte", "Latte de caramelo helado", "Latte karamèl glase"], ["Espresso, milk and caramel sauce over ice. The sauce is made with cream", "Espresso, leche y salsa de caramelo con hielo. La salsa lleva crema", "Espresso, lèt ak sòs karamèl sou glas. Sòs la fèt ak krèm"],
    { t: ["iced"], sizes: [oz(16, 6.25, 270, 128, 32), oz(24, 7.25, 380, 192, 46)], a: ["milk"], sens: COFFEE_SENS, maySens: ["corn"], diet: VEGGIE, mods: ["milk", "extras"] }),
  item("miami-iced-latte", "iced-coffee", ["Miami iced latte", "Latte helado Miami", "Latte glase Miami"], ["Espresso, milk and house guava syrup over ice, our Miami signature", "Espresso, leche y sirope de guayaba de la casa con hielo, nuestra firma de Miami", "Espresso, lèt ak siwo gwayav lakay sou glas, siyati Miami nou an"],
    { t: ["iced"], sizes: [oz(16, 6.25, 250, 128, 30), oz(24, 7.25, 360, 192, 43)], a: ["milk"], sens: COFFEE_SENS, maySens: ["corn"], diet: VEGGIE, mods: ["milk", "extras"], tags: ["new", "featured"] }),
  item("vietnamese-iced-coffee", "iced-coffee", ["Vietnamese-style iced coffee", "Café helado estilo vietnamita", "Kafe glase style Vyetnam"], ["Strong coffee over ice with sweetened condensed milk", "Café fuerte con hielo y leche condensada azucarada", "Kafe fò sou glas ak lèt kondanse sikre"],
    { t: ["iced"], sizes: [oz(12, 5.75, 190, 128, 26), oz(16, 6.5, 260, 128, 36)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["extras"] }),
  item("iced-colada", "iced-coffee", ["Iced colada (to share)", "Colada helada (para compartir)", "Colada glase (pou pataje)"], ["A big sweet Cuban coffee over ice with small cups for sharing, the Miami way", "Un gran café cubano dulce con hielo y vasitos para compartir, al estilo de Miami", "Yon gwo kafe kiben dous sou glas ak ti gode pou pataje, jan Miami fè l"],
    { t: ["iced"], sizes: [S("32oz", "32 oz (4 small cups)", "32 oz (4 vasitos)", 32, 8.5, 200, 320, 48, "32 oz (4 ti gode)")], sens: COFFEE_SENS, diet: ["vegan", "vegetarian", "gluten-free", "dairy-free"], mods: ["extras"], tags: ["new", "featured"] }),
  // ----- cold brew -----
  item("sweet-cream-cold-brew", "cold", ["Sweet cream cold brew", "Cold brew con crema dulce", "Cold brew ak krèm dous"], ["Slow-steeped cold brew topped with vanilla sweet cream", "Cold brew infusionado lento con crema dulce de vainilla", "Cold brew tranpe dousman ak krèm dous vaniy anwo"],
    { t: ["iced"], sizes: [oz(16, 6.25, 150, 205, 14), oz(24, 7.25, 220, 310, 21)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["extras"] }),
  item("coconut-cream-cold-brew", "cold", ["Coconut cream cold brew", "Cold brew de crema de coco", "Cold brew krèm kokoye"], ["Cold brew with coconut milk and a hint of vanilla. No dairy in the recipe", "Cold brew con leche de coco y un toque de vainilla. La receta no lleva lácteos", "Cold brew ak lèt kokoye ak yon ti vaniy. Resèt la pa gen lèt bèf"],
    { t: ["iced"], sizes: [oz(16, 6.5, 110, 205, 12), oz(24, 7.5, 160, 310, 17)], sens: ["caffeine", "coconut"], diet: ["vegan", "vegetarian", "dairy-free"], mods: ["extras"] }),
  item("guava-cold-brew-tonic", "cold", ["Guava cold brew tonic", "Cold brew tónico de guayaba", "Cold brew tonik gwayav"], ["Cold brew, guava purée and sparkling tonic over ice. Bright and bubbly", "Cold brew, puré de guayaba y tónica con gas con hielo. Vivo y burbujeante", "Cold brew, pire gwayav ak tonik ak gaz sou glas. Fre e plen ti boul"],
    { t: ["iced"], sizes: [oz(16, 6.5, 110, 205, 22)], sens: COFFEE_SENS, diet: ["vegan", "vegetarian", "gluten-free", "dairy-free"], tags: ["new"] }),
  // ----- tea -----
  item("matcha-latte", "tea", ["Matcha latte", "Latte de matcha", "Latte matcha"], ["Ceremonial-grade matcha whisked with milk. Hot or iced", "Matcha de grado ceremonial batido con leche. Caliente o con hielo", "Matcha bat ak lèt. Cho oswa glase"],
    { t: ["hot", "iced"], sizes: [oz(12, 5.5, 180, 70, 20), oz(16, 6.25, 230, 95, 26)], a: ["milk"], sens: COFFEE_SENS, diet: VEGGIE, mods: ["hot-or-iced", "milk"], tags: ["new"] }),
  item("chai-latte", "tea", ["Chai latte", "Latte chai", "Latte chai"], ["Spiced black tea with steamed milk and cinnamon. Hot or iced", "Té negro especiado con leche vaporizada y canela. Caliente o con hielo", "Te nwa epise ak lèt chofe ak kanèl. Cho oswa glase"],
    { t: ["hot", "iced"], sizes: [oz(12, 5.25, 190, 50, 28), oz(16, 5.95, 250, 70, 36)], a: ["milk"], sens: ["caffeine", "cinnamon"], maySens: ["honey"], diet: VEGGIE, mods: ["hot-or-iced", "milk"] }),
  item("hibiscus-iced-tea", "tea", ["Hibiscus iced tea", "Té helado de jamaica", "Te glase ibiskis"], ["Tart ruby hibiscus tea, lightly sweetened, over ice", "Té de jamaica (flor de hibisco) rojo y ácido, ligeramente endulzado, con hielo", "Te ibiskis wouj ak yon ti gou si, yon ti kras dousi, sou glas"],
    { t: ["iced"], sizes: [oz(16, 3.95, 60, 0, 14), oz(24, 4.5, 90, 0, 21)], diet: VEGAN_FREE, tags: ["new"] }),
  item("chamomile-tea", "tea", ["Chamomile tea", "Té de manzanilla", "Te kamomil"], ["Soothing caffeine-free herbal tea. Hot or iced, unsweetened", "Té de hierbas relajante sin cafeína. Caliente o con hielo, sin azúcar", "Te zèb ki kalme san kafeyin. Cho oswa glase, san sik"],
    { t: ["hot", "iced"], sizes: [oz(12, 3.25, 0, 0, 0), oz(16, 3.75, 0, 0, 0)], diet: VEGAN_FREE, mods: ["hot-or-iced"] }),
  // ----- refreshers -----
  item("guava-lemonade", "refreshers", ["Guava lemonade", "Limonada de guayaba", "Limonad gwayav"], ["Fresh-squeezed lemonade shaken with guava purée over ice", "Limonada recién exprimida mezclada con puré de guayaba y hielo", "Limonad fre prese ak pire gwayav sou glas"],
    { t: ["iced"], sizes: [oz(16, 4.95, 150, null, 36), oz(24, 5.95, 220, null, 53)], diet: VEGAN_FREE, tags: ["new", "featured"] }),
  item("passion-fruit-lemonade", "refreshers", ["Passion-fruit lemonade", "Limonada de maracuyá", "Limonad frwi pasyon"], ["Tart lemonade with sweet passion-fruit purée and ice", "Limonada ácida con puré dulce de maracuyá y hielo", "Limonad si ak pire frwi pasyon dous ak glas"],
    { t: ["iced"], sizes: [oz(16, 4.95, 140, null, 33), oz(24, 5.95, 210, null, 49)], diet: VEGAN_FREE }),
  item("mango-refresher", "refreshers", ["Mango refresher", "Refresco de mango", "Rafrechisman mango"], ["Mango and lime shaken with sparkling water over ice", "Mango y limón con agua con gas y hielo", "Mango ak sitwon vèt souke ak dlo ak gaz sou glas"],
    { t: ["iced"], sizes: [oz(16, 4.95, 130, null, 30), oz(24, 5.95, 190, null, 44)], diet: VEGAN_FREE }),
  // ----- smoothies and batidos -----
  item("mamey-batido", "smoothies", ["Mamey batido", "Batido de mamey", "Batido mamey"], ["Creamy Cuban-style shake of ripe mamey blended with milk and ice", "Batido cremoso al estilo cubano de mamey maduro con leche y hielo", "Batido krèmè style Kiben ak mamey mi, lèt ak glas"],
    { t: ["frozen"], sizes: [S("16oz", "16 oz", "16 oz", 16, 6.5, 330, null, 44), S("24oz", "24 oz", "24 oz", 24, 7.75, 470, null, 63)], a: ["milk"], diet: VEGGIE, mods: ["frozen-milk"], tags: ["new", "featured"] }),
  item("mango-smoothie", "smoothies", ["Mango smoothie", "Smoothie de mango", "Smoothie mango"], ["Mango, orange juice and ice blended smooth. No dairy in the recipe", "Mango, jugo de naranja y hielo licuados. La receta no lleva lácteos", "Mango, ji zoranj ak glas melanje lis. Resèt la pa gen lèt bèf"],
    { t: ["frozen"], sizes: [S("16oz", "16 oz", "16 oz", 16, 6.25, 220, null, 40), S("24oz", "24 oz", "24 oz", 24, 7.25, 320, null, 58)], diet: VEGAN_FREE }),
  item("strawberry-banana-smoothie", "smoothies", ["Strawberry-banana smoothie", "Smoothie de fresa y plátano", "Smoothie frèz ak bannann"], ["Strawberries, banana and yogurt blended with ice", "Fresas, plátano y yogur licuados con hielo", "Frèz, bannann ak yogout melanje ak glas"],
    { t: ["frozen"], sizes: [S("16oz", "16 oz", "16 oz", 16, 6.25, 250, null, 38), S("24oz", "24 oz", "24 oz", 24, 7.25, 360, null, 55)], a: ["milk"], sens: ["banana", "strawberry"], diet: VEGGIE }),
  item("papaya-batido", "smoothies", ["Papaya batido", "Batido de papaya", "Batido papay"], ["Papaya blended with milk, a little sugar and ice", "Papaya licuada con leche, un poco de azúcar y hielo", "Papay melanje ak lèt, yon ti kras sik ak glas"],
    { t: ["frozen"], sizes: [S("16oz", "16 oz", "16 oz", 16, 6.25, 280, null, 36), S("24oz", "24 oz", "24 oz", 24, 7.25, 400, null, 52)], a: ["milk"], diet: VEGGIE, mods: ["frozen-milk"] }),
  // ----- juices -----
  item("fresh-orange-juice", "juices", ["Fresh orange juice", "Jugo de naranja fresco", "Ji zoranj fre"], ["Oranges squeezed to order, nothing added", "Naranjas exprimidas al momento, sin nada añadido", "Zoranj prese lè ou kòmande, pa gen anyen ajoute"],
    { t: ["iced"], sizes: [oz(12, 4.5, 150, null, 28), oz(16, 5.5, 200, null, 37)], diet: VEGAN_FREE, tags: ["new"] }),
  item("carrot-orange-juice", "juices", ["Carrot-orange juice", "Jugo de zanahoria y naranja", "Ji kawòt ak zoranj"], ["Fresh carrot and orange juice, pressed to order", "Jugo fresco de zanahoria y naranja, exprimido al momento", "Ji kawòt ak zoranj fre, prese lè ou kòmande"],
    { t: ["iced"], sizes: [oz(12, 4.95, 130, null, 22), oz(16, 5.95, 180, null, 30)], diet: VEGAN_FREE }),
  // ----- hot chocolate and kids -----
  item("hot-chocolate", "chocolate", ["Hot chocolate", "Chocolate caliente", "Chokola cho"], ["Dark chocolate and steamed milk. Add whipped cream if you like", "Chocolate oscuro y leche vaporizada. Agrega crema batida si quieres", "Chokola nwa ak lèt chofe. Ajoute krèm bat si ou vle"],
    { t: ["hot"], sizes: [oz(12, 4.5, 300, 10, 32), oz(16, 5.25, 380, 15, 41)], a: ["milk"], may: ["soybeans"], sens: ["cocoa", "caffeine"], diet: VEGGIE, mods: ["milk", "frozen-addins"] }),
  item("cuban-chocolate", "chocolate", ["Cuban chocolate", "Chocolate cubano", "Chokola kiben"], ["Thick, rich chocolate with a pinch of cinnamon, made for dunking churros or toast", "Chocolate espeso y rico con una pizca de canela, ideal para mojar churros o tostadas", "Chokola epè ak yon ti kanèl, bon pou tranpe churro oswa tòs"],
    { t: ["hot"], sizes: [oz(8, 5.25, 330, 10, 34), oz(12, 6.25, 450, 15, 46)], a: ["milk"], may: ["soybeans"], sens: ["cocoa", "cinnamon", "caffeine"], diet: VEGGIE, tags: ["new"] }),
  item("kids-hot-chocolate", "chocolate", ["Kids' hot chocolate", "Chocolate caliente para niños", "Chokola cho pou timoun"], ["A kid-size warm (not hot) chocolate", "Un chocolate tibio (no caliente) en tamaño para niños", "Yon ti chokola tyèd (pa two cho) pou timoun"],
    { t: ["hot"], sizes: [oz(8, 2.95, 190, 5, 22)], a: ["milk"], may: ["soybeans"], sens: ["cocoa", "caffeine"], diet: VEGGIE, mods: ["milk"] }),
  item("kids-chocolate-milk", "chocolate", ["Kids' chocolate milk", "Leche con chocolate para niños", "Lèt chokola pou timoun"], ["Cold milk with chocolate syrup", "Leche fría con sirope de chocolate", "Lèt frèt ak siwo chokola"],
    { t: ["iced"], sizes: [oz(8, 2.95, 190, 5, 22)], a: ["milk"], may: ["soybeans"], sens: ["cocoa", "caffeine"], diet: VEGGIE, mods: ["milk"] }),
  item("kids-steamer", "chocolate", ["Kids' vanilla steamer", "Leche vaporizada de vainilla para niños", "Lèt chofe vaniy pou timoun"], ["Warm steamed milk with a little vanilla. No coffee", "Leche vaporizada tibia con un poco de vainilla. Sin café", "Lèt chofe tyèd ak yon ti vaniy. Pa gen kafe"],
    { t: ["hot"], sizes: [oz(8, 2.75, 130, null, 12)], a: ["milk"], diet: VEGGIE, mods: ["milk"] }),
  item("kids-apple-juice", "chocolate", ["Kids' apple juice", "Jugo de manzana para niños", "Ji pòm pou timoun"], ["Cold apple juice, small cup", "Jugo de manzana frío, vasito pequeño", "Ji pòm frèt, ti gode"],
    { t: ["iced"], sizes: [oz(8, 2.5, 110, null, 24)], diet: VEGAN_FREE }),
  // ----- pastries -----
  item("guava-only-pastelito", "pastries", ["Guava pastelito", "Pastelito de guayaba", "Pastelito gwayav"], ["Flaky puff pastry filled with sweet guava paste", "Hojaldre relleno de pasta de guayaba dulce", "Pat fèyte ki gen pat gwayav dous anndan"],
    { sizes: [each(2.5, 260, 14)], a: ["wheat", "milk", "eggs"], may: MAYBAKE.concat("sesame"), sens: ["gluten"], diet: VEGGIE }),
  item("coconut-pastelito", "pastries", ["Coconut pastelito", "Pastelito de coco", "Pastelito kokoye"], ["Puff pastry with sweet shredded coconut filling", "Hojaldre con relleno dulce de coco rallado", "Pat fèyte ak ranpli kokoye rape dous"],
    { sizes: [each(2.75, 300, 15)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten", "coconut"], diet: VEGGIE }),
  item("ham-cheese-croissant", "pastries", ["Ham & cheese croissant", "Croissant de jamón y queso", "Croissant jambon ak fwomaj"], ["Butter croissant baked with sliced ham and Swiss", "Croissant de mantequilla horneado con jamón y queso suizo", "Croissant bè kwit ak jambon ak fwomaj swis"],
    { sizes: [each(5.25, 400, 3)], a: ["wheat", "milk", "eggs"], may: ["sesame"], sens: ["gluten"] }),
  item("blueberry-muffin", "pastries", ["Blueberry muffin", "Muffin de arándanos", "Muffin myrtil"], ["Tender muffin full of blueberries with a sugar-crisp top", "Muffin suave lleno de arándanos con tope crujiente de azúcar", "Muffin mou ki plen myrtil ak yon tèt sik kwoustiyan"],
    { sizes: [each(3.75, 420, 32)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE }),
  // ----- cookies -----
  item("chocolate-chip-cookie", "cookies", ["Chocolate chip cookie", "Galleta con chispas de chocolate", "Bonbon ak moso chokola"], ["Big, soft cookie with melty dark chocolate chunks", "Galleta grande y suave con trozos de chocolate oscuro derretido", "Gwo bonbon mou ak moso chokola nwa ki fonn"],
    { sizes: [each(2.75, 330, 24)], a: ["wheat", "milk", "eggs", "soybeans"], may: MAYBAKE, sens: ["gluten", "cocoa"], diet: VEGGIE, tags: ["new"] }),
  item("oatmeal-raisin-cookie", "cookies", ["Oatmeal raisin cookie", "Galleta de avena y pasas", "Bonbon avwan ak rezen sèk"], ["Chewy oatmeal cookie with plump raisins and cinnamon", "Galleta masticable de avena con pasas y canela", "Bonbon avwan ki mou ak rezen sèk ak kanèl"],
    { sizes: [each(2.75, 280, 20)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten", "cinnamon"], diet: VEGGIE }),
  item("guava-cream-cheese-cookie", "cookies", ["Guava & cream cheese cookie", "Galleta de guayaba y queso crema", "Bonbon gwayav ak fwomaj krèm"], ["Soft cookie with a swirl of guava and cream cheese", "Galleta suave con un remolino de guayaba y queso crema", "Bonbon mou ak yon vire gwayav ak fwomaj krèm"],
    { sizes: [each(3, 310, 22)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE, tags: ["new", "staff-pick"] }),
  item("galletas-cubanas", "cookies", ["Cuban butter cookies (galletas)", "Galletas cubanas de mantequilla", "Galèt bè kiben (galletas)"], ["Two crumbly, buttery galletas, just right with a cafecito", "Dos galletas de mantequilla desmenuzables, perfectas con un cafecito", "De galèt bè ki fonn nan bouch, pafè ak yon cafecito"],
    { sizes: [S("two", "2 cookies", "2 galletas", null, 2.5, 190, null, 10, "2 galèt")], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE }),
  // ----- donuts -----
  item("glazed-donut", "donuts", ["Glazed donut", "Donut glaseado", "Donut ak glasaj"], ["Classic yeast donut with a thin sugar glaze", "Donut clásico de levadura con un glaseado fino de azúcar", "Donut klasik ak ledven ak yon glasaj sik mens"],
    { sizes: [each(2.95, 260, 14)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE }),
  item("guava-filled-donut", "donuts", ["Guava-filled donut", "Donut relleno de guayaba", "Donut ranpli ak gwayav"], ["Soft donut filled with guava jam and dusted with sugar", "Donut suave relleno de mermelada de guayaba y azúcar glas", "Donut mou ranpli ak konfitiè gwayav ak sik pidè"],
    { sizes: [each(3.5, 310, 24)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE, tags: ["new", "featured"] }),
  item("dulce-de-leche-donut", "donuts", ["Dulce de leche donut", "Donut de dulce de leche", "Donut dulce de leche"], ["Donut filled with dulce de leche and topped with a caramel glaze", "Donut relleno de dulce de leche con glaseado de caramelo", "Donut ranpli ak dulce de leche ak glasaj karamèl anwo"],
    { sizes: [each(3.5, 330, 26)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE }),
  item("chocolate-donut", "donuts", ["Chocolate donut", "Donut de chocolate", "Donut chokola"], ["Yeast donut dipped in chocolate glaze", "Donut de levadura bañado en glaseado de chocolate", "Donut ledven tranpe nan glasaj chokola"],
    { sizes: [each(3.25, 300, 20)], a: ["wheat", "milk", "eggs", "soybeans"], may: MAYBAKE, sens: ["gluten", "cocoa"], diet: VEGGIE }),
  // ----- desserts -----
  item("flan", "desserts", ["Flan", "Flan", "Flan"], ["Silky caramel custard, made the Cuban way", "Flan sedoso de caramelo, hecho a la cubana", "Flan swa ak karamèl, fèt jan Kiben yo fè l"],
    { sizes: [each(4.5, 300, 38)], a: ["milk", "eggs"], diet: VEGGIE, tags: ["staff-pick"] }),
  item("tres-leches-cup", "desserts", ["Tres leches cup", "Tres leches en vasito", "Tres leches nan gode"], ["Sponge cake soaked in three milks, topped with whipped cream", "Bizcocho empapado en tres leches con crema batida", "Gato tranpe nan twa lèt ak krèm bat anwo"],
    { sizes: [each(5.5, 380, 36)], a: ["wheat", "milk", "eggs"], may: MAYBAKE, sens: ["gluten"], diet: VEGGIE, tags: ["new"] }),
  // ----- sandwiches -----
  item("cuban-sandwich", "sandwiches", ["Cuban sandwich", "Sándwich cubano", "Sandwich kiben"], ["Roast pork, ham, Swiss, pickles and mustard on pressed Cuban bread", "Cerdo asado, jamón, queso suizo, pepinillos y mostaza en pan cubano a la plancha", "Kochon boukannen, jambon, fwomaj swis, konkonm sale ak moutad sou pen kiben peze"],
    { sizes: [each(10.95, 700, 5)], a: ["wheat", "milk"], may: ["sesame"], sens: ["gluten", "mustard"], tags: ["featured"] }),
  item("medianoche", "sandwiches", ["Medianoche", "Medianoche", "Medianoche"], ["The midnight sandwich: Cuban fillings on soft, sweet egg bread", "El sándwich de medianoche: relleno cubano en pan dulce de huevo", "Sandwich minwi a: ranpli kiben sou pen dous ak ze"],
    { sizes: [each(10.95, 690, 9)], a: ["wheat", "milk", "eggs"], may: ["sesame"], sens: ["gluten", "mustard"], tags: ["new", "featured"] }),
  item("bikini-sandwich", "sandwiches", ["Bikini sandwich", "Sándwich bikini", "Sandwich bikini"], ["Spanish-style pressed ham and melted cheese on soft white bread", "Jamón y queso derretido prensados en pan blanco suave, al estilo español", "Jambon ak fwomaj fondi peze sou pen blan mou, style Espay"],
    { sizes: [each(9, 520, 3)], a: ["wheat", "milk"], may: ["sesame"], sens: ["gluten"] }),
];

// Starter items keep their data; they gain Kreyòl text and an illustration entry.
const starter = menu.items.filter((it) => !fresh.some((f) => f.id === it.id));
for (const it of starter) {
  const h = htOld[it.id];
  if (h) { it.name.ht = h[0]; it.description.ht = h[1]; }
  for (const sz of it.sizes) sz.label.ht = sizeHt[sz.id] ?? sz.label.en;
  it.photo = photo(it.id, it.name);
  // Hollyspitler: "make it dairy-free" is a claim we can't support (FORBIDDEN_CLAIMS); say what the swap does instead.
  it.description.en = it.description.en.replace("Ask for oat milk to make it dairy-free", "Ask for oat milk to leave the milk out");
  // The parfait copy said "gluten-free almond granola": an X-free claim about food that the kitchen has not confirmed.
  if (it.id === "yogurt-parfait") { it.description.en = "Greek yogurt, mango, berries and almond granola"; it.description.es = "Yogur griego, mango, frutos rojos y granola de almendra"; }
}
menu.items = [...starter, ...fresh];
menu.htDraft = true;

// Category/size text for the pastry/tea renames above.
// ---------- specials and weather picks ----------
const sp = (itemId, en, es, ht) => ({ itemId, note: T(en, es, ht) });
menu.dailySpecials = {
  sun: sp("guava-pastelito", "A Miami classic to start your Sunday.", "Un clásico de Miami para empezar el domingo.", "Yon klasik Miami pou kòmanse dimanch ou."),
  mon: sp("cortadito", "Start the week strong with our Cuban cortadito.", "Empiece la semana con fuerza con nuestro cortadito.", "Kòmanse semèn nan ak fòs ak cortadito kiben nou an."),
  tue: sp("iced-colada", "Tuesday is for sharing: an iced colada and four little cups.", "El martes se comparte: una colada helada y cuatro vasitos.", "Madi se pou pataje: yon colada glase ak kat ti gode."),
  wed: sp("matcha-latte", "Midweek reset: a creamy matcha latte, hot or iced.", "Pausa a mitad de semana: un latte de matcha cremoso, caliente o frío.", "Yon ti poze nan mitan semèn nan: latte matcha krèmè, cho oswa glase."),
  thu: sp("mamey-batido", "Thursday treat: a mamey batido, thick and cold.", "El gusto del jueves: un batido de mamey, espeso y frío.", "Plezi jedi: yon batido mamey, epè e frèt."),
  fri: sp("miami-iced-latte", "Friday signature: our Miami iced latte, with guava.", "La firma del viernes: nuestro latte helado Miami, con guayaba.", "Siyati vandredi: latte glase Miami nou an, ak gwayav."),
  sat: sp("medianoche", "Open until midnight: the medianoche, a midnight classic.", "Abiertos hasta la medianoche: la medianoche, un clásico nocturno.", "Louvri jiska minwi: medianoche la, yon klasik nan nwit."),
};
menu.weatherPicks = {
  hot: sp("mango-smoothie", "Beat the Miami heat with something frozen and fruity.", "Combata el calor de Miami con algo frozen y frutal.", "Bat chalè Miami ak yon bagay ki jele e ki gen gou frwi."),
  warm: sp("guava-lemonade", "Warm day, cold guava lemonade.", "Día cálido, limonada de guayaba bien fría.", "Jou cho, limonad gwayav byen frèt."),
  mild: sp("cortadito", "A perfect day for a cortadito.", "Un día perfecto para un cortadito.", "Yon jou pafè pou yon cortadito."),
  cool: sp("cuban-chocolate", "A cool Miami morning calls for thick Cuban chocolate.", "Una mañana fresca en Miami pide chocolate cubano espeso.", "Yon maten frechè Miami mande chokola kiben epè."),
  rain: sp("cuban-toast", "Rainy day: Cuban toast for dunking in your café con leche.", "Día de lluvia: tostada cubana para mojar en su café con leche.", "Jou lapli: tòs kiben pou tranpe nan kafe ak lèt ou."),
};

menu.menuVersion = "2026-12-10.4";
menu.updated = TODAY;
writeFileSync(path, `${JSON.stringify(menu, null, 2)}\n`);
console.log(`menu.json: ${menu.items.length} items, ${menu.categories.length} categories`);
