// ONE-TIME generator (Phase 5b, 2026-12-12): grows data/menu.json from 80 to about 113 items, adds the option groups a real café has
// (milks, decaf/half-caf, syrups, sweetness, ice, toppings, bread and wrap choice, breakfast add-ons) and tags the new avoidable
// ingredients (oats, fruits, additives...). After it has run, data/menu.json is the source of truth again; edit the menu through the console.
// Run: node scripts/menu-bigger.mjs && node scripts/make-illustrations.mjs   (idempotent: it removes what it added before re-adding)
//
// EVERYTHING HERE IS A PLACEHOLDER the owner must confirm (docs/placeholders.md): prices are in the range of similar items, calories are
// FDA-rounded estimates, and every allergen and ingredient tag is drafted from the recipe description, "not yet reviewed by the owner".
// Generic names only: no brand names.
import { readFileSync, writeFileSync } from "node:fs";

const path = new URL("../data/menu.json", import.meta.url).pathname;
const menu = JSON.parse(readFileSync(path, "utf8"));
const TODAY = "2026-12-12";
const T = (en, es, ht) => ({ en, es, ht });
const est = { status: "estimated", method: "recipe-calculation", estimatedAt: TODAY };
const estOpt = { status: "estimated", method: "supplier-spec", estimatedAt: TODAY };
const uniq = (a) => [...new Set(a)];

// ---------- option groups ----------
const opt = (id, name, priceDelta, cal, extra = {}) => ({ id, name, priceDelta, calorieDelta: { default: cal }, ...extra, nutritionSource: estOpt });
const NEW_MILKS = [
  opt("two-percent-milk", T("2% milk", "Leche al 2%", "Lèt 2%"), 0, -20, { allergens: ["milk"] }),
  opt("skim-milk", T("Skim milk", "Leche descremada", "Lèt san grès"), 0, -50, { allergens: ["milk"] }),
  opt("lactose-free-milk", T("Milk with the lactose removed (still milk)", "Leche con la lactosa removida (sigue siendo leche)", "Lèt ak laktoz retire (se toujou lèt)"), 0.5, 0, { allergens: ["milk"] }),
  opt("soy-milk", T("Soy milk", "Leche de soya", "Lèt soya"), 0.75, -40, { allergens: ["soybeans"], removesAllergens: ["milk"] }),
  opt("coconut-milk", T("Coconut milk", "Leche de coco", "Lèt kokoye"), 0.75, -50, { sensitivities: ["coconut"], removesAllergens: ["milk"] }),
  opt("macadamia-milk", T("Macadamia milk", "Leche de macadamia", "Lèt makadamya"), 1, -70, { allergens: ["tree-nuts"], removesAllergens: ["milk"] }),
];
const NEW_GROUP_IDS = ["caffeine-level", "syrups", "sweetness", "ice-level", "toppings", "bread", "wrap-choice", "breakfast-addons"];
const group = (id, name, selection, min, max, defaultOptionId, options) => ({ id, name, selection, min, max, ...(defaultOptionId ? { defaultOptionId } : {}), options });
const GROUPS = [
  group("caffeine-level", T("Caffeine", "Cafeína", "Kafeyin"), "single", 0, 1, null, [
    opt("decaf", T("Decaf", "Descafeinado", "San kafeyin (decaf)"), 0, 0, { caffeineMgDelta: -120, mayContainSensitivities: ["caffeine"] }),
    opt("half-caf", T("Half-caf", "Mitad descafeinado", "Mwatye decaf"), 0, 0, { caffeineMgDelta: -60, sensitivities: ["caffeine"] }),
  ]),
  group("syrups", T("Syrup", "Sirope", "Siwo"), "multiple", 0, 2, null, [
    opt("vanilla-syrup", T("Vanilla syrup", "Sirope de vainilla", "Siwo vanil"), 0.6, 60, {}),
    opt("caramel-syrup", T("Caramel syrup", "Sirope de caramelo", "Siwo karamèl"), 0.6, 60, { mayContain: ["milk"] }),
    opt("hazelnut-syrup", T("Hazelnut syrup", "Sirope de avellana", "Siwo noazèt"), 0.6, 60, { allergens: ["tree-nuts"] }),
    opt("guava-syrup", T("Guava syrup", "Sirope de guayaba", "Siwo gwayav"), 0.6, 60, {}),
    opt("coconut-syrup", T("Coconut syrup", "Sirope de coco", "Siwo kokoye"), 0.6, 60, { sensitivities: ["coconut"] }),
    opt("sugar-free-vanilla-syrup", T("Sugar-free vanilla syrup", "Sirope de vainilla sin azúcar", "Siwo vanil san sik"), 0.6, 0, { sensitivities: ["sugar-alcohols"], mayContainSensitivities: ["aspartame"] }),
    opt("cinnamon-dolce-syrup", T("Cinnamon dolce syrup", "Sirope de canela dulce", "Siwo kanèl dous"), 0.6, 60, { sensitivities: ["cinnamon"] }),
  ]),
  group("sweetness", T("Sweetness", "Dulzor", "Dousè"), "single", 1, 1, "regular-sweet", [
    opt("regular-sweet", T("Regular sweetness", "Dulzor normal", "Dousè nòmal"), 0, 0, {}),
    opt("half-sweet", T("Half sweet", "Mitad de dulce", "Mwatye dous"), 0, -30, {}),
    opt("unsweetened", T("Unsweetened", "Sin endulzar", "San sik"), 0, -60, {}),
  ]),
  group("ice-level", T("Ice", "Hielo", "Glas"), "single", 1, 1, "regular-ice", [
    opt("no-ice", T("No ice", "Sin hielo", "San glas"), 0, 0, {}), opt("light-ice", T("Light ice", "Poco hielo", "Ti glas"), 0, 0, {}),
    opt("regular-ice", T("Regular ice", "Hielo normal", "Glas nòmal"), 0, 0, {}), opt("extra-ice", T("Extra ice", "Extra hielo", "Plis glas"), 0, 0, {}),
  ]),
  group("toppings", T("Toppings", "Toppings", "Topping"), "multiple", 0, 3, null, [
    opt("whipped-cream-topping", T("Whipped cream", "Crema batida", "Krèm bat"), 0.75, 80, { allergens: ["milk"] }),
    opt("cinnamon-topping", T("Cinnamon", "Canela", "Kanèl"), 0, 0, { sensitivities: ["cinnamon"] }),
    opt("cocoa-powder-topping", T("Cocoa powder", "Cacao en polvo", "Poud kakao"), 0, 5, { sensitivities: ["cocoa"] }),
    opt("caramel-drizzle", T("Caramel drizzle", "Hilo de caramelo", "Fil karamèl"), 0.5, 50, { allergens: ["milk"] }),
  ]),
  group("bread", T("Bread", "Pan", "Pen"), "single", 1, 1, "cuban-bread", [
    opt("cuban-bread", T("Cuban bread", "Pan cubano", "Pen kiben"), 0, 0, { allergens: ["wheat"], sensitivities: ["gluten"], mayContain: ["sesame"] }),
    opt("whole-wheat-bread", T("Whole wheat bread", "Pan integral", "Pen ble antye"), 0, -10, { allergens: ["wheat"], sensitivities: ["gluten"] }),
    opt("no-wheat-bread", T("Bread made without wheat flour (may contain wheat)", "Pan hecho sin harina de trigo (puede contener trigo)", "Pen ki fèt san farin ble (ka genyen ble)"), 1.5, -20,
      { removesAllergens: ["wheat"], removesSensitivities: ["gluten"], mayContain: ["wheat"], mayContainSensitivities: ["gluten"] }),
  ]),
  group("wrap-choice", T("Wrap", "Tortilla", "Tòtya"), "single", 1, 1, "flour-tortilla", [
    opt("flour-tortilla", T("Flour tortilla", "Tortilla de harina", "Tòtya farin"), 0, 0, { allergens: ["wheat"], sensitivities: ["gluten"] }),
    opt("whole-wheat-tortilla", T("Whole wheat tortilla", "Tortilla integral", "Tòtya ble antye"), 0, -10, { allergens: ["wheat"], sensitivities: ["gluten"] }),
    opt("no-wheat-tortilla", T("Wrap made without wheat flour (may contain wheat)", "Tortilla hecha sin harina de trigo (puede contener trigo)", "Tòtya ki fèt san farin ble (ka genyen ble)"), 1.5, -20,
      { removesAllergens: ["wheat"], removesSensitivities: ["gluten"], mayContain: ["wheat"], mayContainSensitivities: ["gluten"] }),
  ]),
  group("breakfast-addons", T("Add-ons", "Extras", "Ajoutman"), "multiple", 0, 3, null, [
    opt("add-avocado", T("Avocado", "Aguacate", "Zaboka"), 1.5, 80, { sensitivities: ["avocado"] }),
    opt("add-bacon-slices", T("Bacon", "Tocino", "Bekonn"), 1.5, 90, { removesDietary: ["vegetarian"] }),
    opt("add-ham", T("Ham", "Jamón", "Jambon"), 1.25, 60, { removesDietary: ["vegetarian"] }),
    opt("add-egg", T("Extra egg", "Huevo extra", "Ze siplemantè"), 1, 70, { allergens: ["eggs"] }),
    opt("add-cheese", T("Extra cheese", "Queso extra", "Plis fwomaj"), 0.75, 80, { allergens: ["milk"] }),
  ]),
];
// Drop groups from an earlier run, then add the milks to the three milk groups and the new groups to the menu.
menu.modifierGroups = menu.modifierGroups.filter((g) => !NEW_GROUP_IDS.includes(g.id));
for (const g of menu.modifierGroups.filter((x) => ["milk", "add-milk", "frozen-milk"].includes(x.id))) {
  g.options = g.options.filter((o) => !NEW_MILKS.some((m) => m.id === o.id));
  g.options.push(...structuredClone(NEW_MILKS));
  const oat = g.options.find((o) => o.id === "oat-milk");
  if (oat) { oat.sensitivities = ["oats"]; oat.mayContain = ["wheat"]; oat.mayContainSensitivities = ["gluten"]; } // oat milk: oats, and may contain wheat/gluten (shared processing)
}
menu.modifierGroups.push(...GROUPS);

// ---------- categories ----------
if (!menu.categories.some((c) => c.id === "wraps-salads")) menu.categories.push({ id: "wraps-salads", name: T("Wraps, salads & soup", "Wraps, ensaladas y sopa", "Wrap, salad ak soup"), order: 17, kind: "food" });

// ---------- items ----------
const S = (id, en, es, oz, price, calories, caffeineMg, sugarG, ht) => ({ id, label: T(en, es, ht ?? en), ...(oz ? { volumeFlOz: oz } : {}), price, calories, ...(caffeineMg != null ? { caffeineMg } : {}), ...(sugarG != null ? { sugarG } : {}) });
const oz = (n, price, cal, caf, sugar) => S(`${n}oz`, `${n} oz`, `${n} oz`, n, price, cal, caf, sugar);
const each = (price, cal, sugar) => S("each", "Each", "Unidad", null, price, cal, null, sugar, "Chak");
const alt = (n) => T(`Illustration: ${n.en}. Real photo coming.`, `Ilustración: ${n.es}. Foto real próximamente.`, `Ilistrasyon: ${n.ht}. Foto reyèl la ap vini.`);
const BAKE_MAY = ["tree-nuts", "peanuts"]; // shared bakery equipment, like the existing bakery items (placeholder until the owner confirms the kitchen)
const PLAIN = ["vegan", "vegetarian", "gluten-free", "dairy-free", "nut-free"];
function item(id, categoryId, name, desc, o) {
  const it = {
    id, categoryId, name: T(...name), description: T(...desc), ...(o.t ? { temperature: o.t } : {}), sizes: o.sizes, allergens: o.a ?? [],
    ...(o.may?.length ? { mayContain: o.may } : {}), ...(o.sens?.length ? { sensitivities: o.sens } : {}), ...(o.maySens?.length ? { mayContainSensitivities: o.maySens } : {}),
    dietary: o.diet ?? [], ...(o.mods?.length ? { modifierGroupIds: o.mods } : {}), ...(o.ing?.length ? { ingredients: o.ing } : {}), ...(o.tags?.length ? { tags: o.tags } : {}),
    availability: { status: "available" }, nutritionSource: est,
  };
  it.photo = { src: `/images/menu/${id}.svg`, alt: alt(it.name), width: 800, height: 600, illustration: true };
  return it;
}
const WHEAT = ["gluten"];
const NEW_ITEMS = [
  // ----- breakfast -----
  item("breakfast-sandwich", "breakfast", ["Breakfast sandwich", "Sándwich de desayuno", "Sandwich manje maten"], ["Scrambled egg and melted cheddar on your choice of bread. Add bacon, ham or avocado", "Huevo revuelto y cheddar derretido en el pan que elija. Agregue tocino, jamón o aguacate", "Ze brase ak cheddar fondi sou pen ou chwazi a. Ajoute bekonn, jambon oswa zaboka"],
    { sizes: [each(6.25, 480, 4)], a: ["eggs", "milk", "wheat"], may: ["sesame"], sens: WHEAT, diet: ["vegetarian"], mods: ["bread", "breakfast-addons"] }),
  item("bagel-cream-cheese", "breakfast", ["Bagel with cream cheese", "Bagel con queso crema", "Bagel ak fwomaj krèm"], ["A toasted bagel with a generous spread of cream cheese", "Un bagel tostado con una buena capa de queso crema", "Yon bagel griye ak yon bon kouch fwomaj krèm"],
    { sizes: [each(4.5, 380, 6)], a: ["wheat", "milk"], may: ["sesame", "eggs"], sens: WHEAT, diet: ["vegetarian"], mods: ["breakfast-addons"] }),
  item("quiche-slice", "breakfast", ["Quiche slice", "Porción de quiche", "Tranch quiche"], ["A warm slice of spinach and cheese quiche in a flaky crust", "Una porción tibia de quiche de espinaca y queso en masa hojaldrada", "Yon tranch cho quiche epina ak fwomaj nan yon kwout lejè"],
    { sizes: [each(6, 420, 3)], a: ["eggs", "milk", "wheat"], sens: [...WHEAT, "onion", "garlic"], diet: ["vegetarian"] }),
  item("oatmeal-bowl", "breakfast", ["Oatmeal bowl", "Tazón de avena", "Bòl avwan"], ["Hot oats made with water, cinnamon and brown sugar", "Avena caliente con agua, canela y azúcar morena", "Avwan cho ak dlo, kanèl ak sik mawon"],
    { sizes: [each(5.25, 240, 10)], sens: ["oats", "cinnamon"], maySens: WHEAT, diet: ["vegan", "vegetarian", "dairy-free"] }),
  item("acai-bowl", "breakfast", ["Açaí bowl", "Tazón de açaí", "Bòl açaí"], ["Blended açaí topped with banana, strawberries, honey and almond granola", "Açaí licuado con plátano, fresas, miel y granola de almendra", "Açaí melanje ak fig, frèz, siwo myèl ak granola zanmann"],
    { sizes: [each(9.25, 380, 28)], a: ["tree-nuts"], sens: ["oats", "banana", "strawberry", "honey"], maySens: WHEAT, diet: ["vegetarian"] }),
  // ----- wraps, salads, soup -----
  item("turkey-wrap", "wraps-salads", ["Turkey wrap", "Wrap de pavo", "Wrap kodenn"], ["Roasted turkey, Swiss, lettuce, tomato and mustard in a tortilla", "Pavo asado, queso suizo, lechuga, tomate y mostaza en tortilla", "Kodenn boukannen, fwomaj swis, leti, tomat ak moutad nan yon tòtya"],
    { sizes: [each(9, 520, 4)], a: ["wheat", "milk"], sens: [...WHEAT, "mustard"], diet: [], mods: ["wrap-choice"] }),
  item("veggie-hummus-wrap", "wraps-salads", ["Veggie hummus wrap", "Wrap vegetal con hummus", "Wrap legim ak hummus"], ["Hummus, cucumber, tomato, carrot and greens in a tortilla", "Hummus, pepino, tomate, zanahoria y verdes en tortilla", "Hummus, konkonm, tomat, kawòt ak legim vèt nan yon tòtya"],
    { sizes: [each(8.25, 480, 3)], a: ["wheat", "sesame"], sens: [...WHEAT, "legumes", "garlic"], diet: ["vegan", "vegetarian", "dairy-free"], mods: ["wrap-choice"] }),
  item("garden-salad", "wraps-salads", ["Garden salad", "Ensalada de la casa", "Salad jaden"], ["Mixed greens, tomato, cucumber and carrot with a house vinaigrette", "Mezcla de verdes, tomate, pepino y zanahoria con vinagreta de la casa", "Melanj legim vèt, tomat, konkonm ak kawòt ak vinèg lakay"],
    { sizes: [each(8.5, 180, 8)], sens: ["mustard", "sulfites"], diet: ["vegan", "vegetarian", "dairy-free"] }),
  item("soup-of-the-day", "wraps-salads", ["Soup of the day: black bean", "Sopa del día: frijoles negros", "Soup jou a: pwa nwa"], ["Today's soup, a Cuban-style black bean soup. Ask staff when the soup changes", "La sopa de hoy, de frijoles negros al estilo cubano. Pregunte al personal cuando cambie", "Soup jodi a, soup pwa nwa kalite kiben. Mande anplwaye yo lè soup la chanje"],
    { sizes: [S("cup", "Cup", "Taza", 8, 4.5, 180, null, 3, "Gode"), S("bowl", "Bowl", "Tazón", 12, 6.5, 280, null, 4, "Bòl")], sens: ["legumes", "onion", "garlic", "celery"], diet: [] }),
  item("chicken-salad-sandwich", "sandwiches", ["Chicken salad sandwich", "Sándwich de ensalada de pollo", "Sandwich salad poul"], ["Creamy chicken salad with celery and lettuce on your choice of bread", "Ensalada cremosa de pollo con apio y lechuga en el pan que elija", "Salad poul krèmè ak seleri ak leti sou pen ou chwazi a"],
    { sizes: [each(8.75, 560, 5)], a: ["eggs", "wheat"], may: ["sesame"], sens: [...WHEAT, "celery", "onion", "mustard"], diet: [], mods: ["bread"] }),
  // ----- bakery -----
  item("banana-nut-muffin", "pastries", ["Banana nut muffin", "Muffin de plátano y nueces", "Muffin fig ak nwa"], ["A moist banana muffin with walnuts and a sugar-crisp top", "Un muffin húmedo de plátano con nueces y tope crujiente de azúcar", "Yon muffin fig mouye ak nwa ak yon tèt sik kwoustiyan"],
    { sizes: [each(3.75, 420, 28)], a: ["wheat", "milk", "eggs", "tree-nuts"], may: ["peanuts", "sesame"], sens: [...WHEAT, "banana"], diet: ["vegetarian"] }),
  item("blueberry-scone", "pastries", ["Blueberry scone", "Scone de arándanos", "Scone myèt"], ["A buttery scone studded with blueberries", "Un scone mantecoso con arándanos", "Yon scone bè ak myèt anndan"],
    { sizes: [each(3.5, 380, 16)], a: ["wheat", "milk", "eggs"], may: BAKE_MAY, sens: WHEAT, diet: ["vegetarian"] }),
  item("cinnamon-roll", "pastries", ["Cinnamon roll", "Rollo de canela", "Woulo kanèl"], ["A warm swirled roll with cinnamon sugar and vanilla icing", "Un rollo tibio en espiral con azúcar de canela y glaseado de vainilla", "Yon woulo cho ak sik kanèl ak glasaj vanil"],
    { sizes: [each(4.5, 480, 34)], a: ["wheat", "milk", "eggs"], may: BAKE_MAY, sens: [...WHEAT, "cinnamon"], diet: ["vegetarian"] }),
  item("brownie", "desserts", ["Brownie", "Brownie", "Brownie"], ["A fudgy dark chocolate brownie", "Un brownie de chocolate oscuro, suave y denso", "Yon brownie chokola nwa mou epi dans"],
    { sizes: [each(3.75, 350, 28)], a: ["wheat", "milk", "eggs", "soybeans"], may: BAKE_MAY, sens: [...WHEAT, "cocoa"], diet: ["vegetarian"] }),
  item("cheesecake-slice", "desserts", ["Cheesecake slice", "Porción de cheesecake", "Tranch cheesecake"], ["Creamy cheesecake on a graham-style crust with guava topping", "Cheesecake cremoso sobre base tipo galleta graham con cobertura de guayaba", "Cheesecake krèmè sou yon baz biskwit ak kouvèti gwayav"],
    { sizes: [each(5.75, 420, 30)], a: ["wheat", "milk", "eggs"], sens: WHEAT, diet: ["vegetarian"], ing: ["guava"] }),
  item("snickerdoodle-cookie", "cookies", ["Snickerdoodle cookie", "Galleta snickerdoodle", "Bonbon snickerdoodle"], ["A soft sugar cookie rolled in cinnamon sugar", "Una galleta suave de azúcar pasada por azúcar con canela", "Yon bonbon sik mou ki woule nan sik kanèl"],
    { sizes: [each(2.75, 270, 18)], a: ["wheat", "milk", "eggs"], may: BAKE_MAY, sens: [...WHEAT, "cinnamon"], diet: ["vegetarian"], ing: ["cookie-dough"] }),
  item("double-chocolate-cookie", "cookies", ["Double chocolate cookie", "Galleta de doble chocolate", "Bonbon doub chokola"], ["A rich chocolate cookie with chocolate chunks", "Una galleta intensa de chocolate con trozos de chocolate", "Yon bonbon chokola rich ak mòso chokola"],
    { sizes: [each(2.75, 290, 20)], a: ["wheat", "milk", "eggs", "soybeans"], may: BAKE_MAY, sens: [...WHEAT, "cocoa"], diet: ["vegetarian"], ing: ["cookie-dough"] }),
  item("cinnamon-sugar-donut", "donuts", ["Cinnamon sugar donut", "Donut de azúcar y canela", "Donut sik ak kanèl"], ["A warm yeast donut tossed in cinnamon sugar", "Un donut de levadura tibio pasado por azúcar y canela", "Yon donut ledven cho ki pase nan sik kanèl"],
    { sizes: [each(2.75, 300, 14)], a: ["wheat", "milk", "eggs"], may: BAKE_MAY, sens: [...WHEAT, "cinnamon"], diet: ["vegetarian"] }),
  // ----- drinks -----
  item("espresso", "espresso", ["Espresso", "Espresso", "Espresso"], ["A straight shot of espresso, single or double", "Un shot de espresso solo, sencillo o doble", "Yon shot espresso dirèk, senp oswa doub"],
    { t: ["hot"], sizes: [oz(1, 2.75, 5, 64, 0), oz(2, 3.5, 10, 128, 0)], sens: ["caffeine"], diet: ["vegan", "vegetarian", "gluten-free", "dairy-free"], mods: ["caffeine-level", "syrups"] }),
  item("flat-white", "espresso", ["Flat white", "Flat white", "Flat white"], ["Double espresso with velvety steamed milk and a thin layer of microfoam", "Doble espresso con leche vaporizada aterciopelada y una capa fina de microespuma", "Doub espresso ak lèt chofe swa ak yon kouch mens mous"],
    { t: ["hot"], sizes: [oz(8, 4.75, 130, 128, 12)], a: ["milk"], sens: ["caffeine"], diet: ["vegetarian"], mods: ["milk", "caffeine-level", "syrups"] }),
  item("mocha", "espresso", ["Mocha", "Mocha", "Mocha"], ["Espresso, dark chocolate sauce and steamed milk. Add whipped cream if you like", "Espresso, salsa de chocolate oscuro y leche vaporizada. Agregue crema batida si gusta", "Espresso, sòs chokola nwa ak lèt chofe. Ajoute krèm bat si ou vle"],
    { t: ["hot"], sizes: [oz(12, 5.75, 290, 128, 30), oz(16, 6.5, 360, 128, 38)], a: ["milk"], may: ["soybeans"], sens: ["caffeine", "cocoa"], diet: ["vegetarian"], mods: ["milk", "caffeine-level", "toppings"], ing: ["chocolate-sauce"] }),
  item("macchiato", "espresso", ["Macchiato", "Macchiato", "Macchiato"], ["Espresso marked with a spoonful of milk foam", "Espresso manchado con una cucharada de espuma de leche", "Espresso make ak yon kiyè mous lèt"],
    { t: ["hot"], sizes: [oz(3, 3.75, 25, 128, 2)], a: ["milk"], sens: ["caffeine"], diet: ["vegetarian"], mods: ["caffeine-level", "syrups"] }),
  item("earl-grey-tea", "tea", ["Earl Grey tea", "Té Earl Grey", "Te Earl Grey"], ["Black tea scented with bergamot orange. Hot or iced, unsweetened", "Té negro aromatizado con naranja bergamota. Caliente o con hielo, sin endulzar", "Te nwa ki gen odè zoranj bèrgamòt. Cho oswa glase, san sik"],
    { t: ["hot", "iced"], sizes: [oz(12, 3.5, 0, 40, 0), oz(16, 4, 0, 55, 0)], sens: ["caffeine", "citrus"], diet: PLAIN, mods: ["hot-or-iced"] }),
  item("peach-iced-tea", "tea", ["Peach iced tea", "Té helado de durazno", "Te glase pèch"], ["Black tea with peach, lightly sweetened, over ice", "Té negro con durazno, ligeramente endulzado, con hielo", "Te nwa ak pèch, yon ti dous, sou glas"],
    { t: ["iced"], sizes: [oz(16, 4.25, 70, 55, 16), oz(24, 4.95, 100, 80, 23)], sens: ["caffeine", "stone-fruits"], diet: PLAIN, mods: ["sweetness", "ice-level"] }),
  item("mocha-cold-brew", "cold", ["Mocha cold brew", "Cold brew de mocha", "Cold brew mocha"], ["Cold brew with dark chocolate sauce and a splash of milk", "Cold brew con salsa de chocolate oscuro y un chorrito de leche", "Cold brew ak sòs chokola nwa ak yon ti lèt"],
    { t: ["iced"], sizes: [oz(16, 5.75, 160, 200, 20), oz(24, 6.75, 230, 300, 29)], a: ["milk"], may: ["soybeans"], sens: ["caffeine", "cocoa"], diet: ["vegetarian"], mods: ["ice-level", "sweetness"], ing: ["chocolate-sauce"] }),
  item("caramel-cold-brew", "cold", ["Caramel cold brew", "Cold brew de caramelo", "Cold brew karamèl"], ["Cold brew with caramel sauce and sweet cream. The sauce is made with cream", "Cold brew con salsa de caramelo y crema dulce. La salsa lleva crema", "Cold brew ak sòs karamèl ak krèm dous. Sòs la fèt ak krèm"],
    { t: ["iced"], sizes: [oz(16, 5.95, 200, 200, 26), oz(24, 6.95, 290, 300, 38)], a: ["milk"], sens: ["caffeine"], diet: ["vegetarian"], mods: ["ice-level", "sweetness"], ing: ["caramel-sauce"] }),
  item("affogato", "desserts", ["Affogato", "Affogato", "Affogato"], ["A scoop of vanilla ice cream with a hot shot of espresso poured over it", "Una bola de helado de vainilla con un shot caliente de espresso encima", "Yon bòl krèm glase vanil ak yon shot espresso cho vide sou li"],
    { sizes: [each(5.5, 190, 18)], a: ["milk", "eggs"], may: ["tree-nuts"], sens: ["caffeine"], diet: ["vegetarian"], ing: ["vanilla-syrup"] }),
  item("babyccino", "chocolate", ["Babyccino", "Babyccino", "Babyccino"], ["Warm milk foam in a small cup with a dusting of cocoa. No coffee", "Espuma de leche tibia en una taza pequeña con un toque de cacao. Sin café", "Mous lèt tyèd nan yon ti tas ak yon ti poud kakao. Pa gen kafe"],
    { t: ["hot"], sizes: [oz(4, 2, 70, null, 6)], a: ["milk"], sens: ["cocoa"], diet: ["vegetarian"], mods: ["milk"] }),
  item("sparkling-water", "refreshers", ["Sparkling water", "Agua con gas", "Dlo gaz"], ["Chilled sparkling water, plain", "Agua con gas fría, natural", "Dlo gaz frèt, nòmal"],
    { t: ["iced"], sizes: [oz(16, 2.5, 0, null, 0)], diet: PLAIN }),
  item("still-water", "refreshers", ["Still water", "Agua natural", "Dlo nòmal"], ["Chilled still water, plain", "Agua natural fría", "Dlo frèt nòmal"],
    { t: ["iced"], sizes: [oz(16, 2, 0, null, 0)], diet: PLAIN }),
  item("pineapple-coconut-smoothie", "smoothies", ["Pineapple coconut smoothie", "Smoothie de piña y coco", "Smoothie anana ak kokoye"], ["Pineapple, coconut milk and ice blended smooth. No dairy in the recipe", "Piña, leche de coco y hielo licuados. Sin lácteos en la receta", "Anana, lèt kokoye ak glas melanje swa. Pa gen letye nan resèt la"],
    { t: ["iced"], sizes: [oz(16, 6.25, 320, null, 44), oz(24, 7.25, 450, null, 62)], sens: ["coconut", "pineapple"], diet: ["vegan", "vegetarian", "dairy-free"] }),
  item("strawberry-lemonade", "refreshers", ["Strawberry lemonade", "Limonada de fresa", "Limonad frèz"], ["Fresh-squeezed lemonade shaken with strawberry purée over ice", "Limonada recién exprimida con puré de fresa y hielo", "Limonad fre peze ak pire frèz sou glas"],
    { t: ["iced"], sizes: [oz(16, 4.95, 170, null, 40), oz(24, 5.95, 250, null, 59)], sens: ["citrus", "strawberry"], diet: PLAIN, mods: ["ice-level"] }),
  item("kiwi-strawberry-refresher", "refreshers", ["Kiwi strawberry refresher", "Refresco de kiwi y fresa", "Rafrechisman kiwi ak frèz"], ["Kiwi and strawberry shaken with apple juice and sparkling water over ice", "Kiwi y fresa agitados con jugo de manzana y agua con gas sobre hielo", "Kiwi ak frèz souke ak ji pòm ak dlo gaz sou glas"],
    { t: ["iced"], sizes: [oz(16, 4.75, 110, null, 26), oz(24, 5.75, 160, null, 38)], sens: ["kiwi", "strawberry", "apple"], diet: PLAIN, mods: ["ice-level"] }),
];
const newIds = new Set(NEW_ITEMS.map((i) => i.id));
menu.items = menu.items.filter((i) => !newIds.has(i.id));
menu.items.push(...NEW_ITEMS);

// ---------- ingredient registry: new links ----------
const link = (ingId, ...ids) => { const ing = menu.ingredients.find((x) => x.id === ingId); void ing; return ids; };
void link;

// ---------- option groups on existing items ----------
const byId = new Map(menu.items.map((i) => [i.id, i]));
const attach = (it, ...gids) => { if (!it) return; it.modifierGroupIds = uniq([...(it.modifierGroupIds ?? []), ...gids]); };
for (const it of menu.items) {
  if (newIds.has(it.id)) continue;
  if (it.categoryId === "espresso") attach(it, "caffeine-level", "syrups");
  if (it.categoryId === "iced-coffee") attach(it, "caffeine-level", "syrups", "ice-level", "sweetness");
  if (it.categoryId === "cold") attach(it, "syrups", "ice-level", "sweetness");
  if (["frozen", "chocolate"].includes(it.categoryId) && it.modifierGroupIds?.includes("milk")) attach(it, "toppings");
}
for (const id of ["grilled-cheese", "bikini-sandwich", "egg-cheese-cuban"]) attach(byId.get(id), "bread");
for (const id of ["avocado-toast", "egg-cheese-cuban"]) attach(byId.get(id), "breakfast-addons");

// ---------- new tags on existing items (drafted from the descriptions; the owner confirms) ----------
const tag = (id, { sens = [], maySens = [] }) => {
  const it = byId.get(id);
  if (!it) throw new Error(`no item ${id}`);
  if (sens.length) it.sensitivities = uniq([...(it.sensitivities ?? []), ...sens]);
  if (maySens.length) it.mayContainSensitivities = uniq([...(it.mayContainSensitivities ?? []), ...maySens].filter((x) => !(it.sensitivities ?? []).includes(x)));
};
tag("overnight-oats", { sens: ["oats"] }); tag("oatmeal-raisin-cookie", { sens: ["oats"] }); tag("lavender-latte", { sens: ["oats"] });
tag("yogurt-parfait", { sens: ["oats"] });
tag("mango-tea", { sens: ["mango"] }); tag("mango-smoothie", { sens: ["mango", "citrus"] }); tag("mango-refresher", { sens: ["mango", "citrus"] });
tag("tropical-fruit-cup", { sens: ["mango", "pineapple", "citrus"] }); tag("kids-apple-juice", { sens: ["apple"] }); tag("bubbly-refresher", { sens: ["citrus", "apple", "strawberry"] });
tag("guava-lemonade", { sens: ["citrus"] }); tag("passion-fruit-lemonade", { sens: ["citrus"] }); tag("fresh-orange-juice", { sens: ["citrus"] }); tag("carrot-orange-juice", { sens: ["citrus"] });
tag("almond-orange-muffin", { sens: ["citrus"] }); tag("avocado-toast", { sens: ["citrus"], maySens: ["garlic"] });
tag("spanish-tortilla", { sens: ["onion"] }); tag("beef-pastelito", { sens: ["onion", "garlic"] }); tag("empanada", { maySens: ["onion", "garlic"] });
tag("cuban-sandwich", { sens: ["garlic"] }); tag("ham-croqueta", { sens: ["onion"] });
// Option tags: refresher flavors carry their fruit (grape: added colour, a placeholder the owner must check with the supplier).
const rf = menu.modifierGroups.find((g) => g.id === "refresher-flavors");
const rfTags = { orange: ["citrus"], apple: ["apple"], strawberry: ["strawberry"], grape: ["food-dyes"] };
for (const o of rf.options) if (rfTags[o.id]) o.sensitivities = uniq([...(o.sensitivities ?? []), ...rfTags[o.id]]);

// ---------- ingredient registry (where products are used; no allergen facts) ----------
const reg = (id) => menu.ingredients.find((x) => x.id === id);
reg("cookie-dough").optionIds ??= undefined;
for (const [id, items] of Object.entries({ "cookie-dough": ["snickerdoodle-cookie", "double-chocolate-cookie"], "caramel-sauce": ["caramel-cold-brew"], "chocolate-sauce": ["mocha", "mocha-cold-brew"], guava: ["cheesecake-slice"], "vanilla-syrup": ["affogato"] })) {
  for (const iid of items) { const it = byId.get(iid); it.ingredients = uniq([...(it.ingredients ?? []), id]); }
}
// Syrup options are the same products as their ingredient entries.
reg("vanilla-syrup").optionIds = ["vanilla-syrup"]; reg("caramel-sauce").optionIds = uniq([...(reg("caramel-sauce").optionIds ?? []), "caramel-syrup"]);
reg("guava").optionIds = uniq([...(reg("guava").optionIds ?? []), "guava-syrup"]);
for (const [id, name, oids] of [["hazelnut-syrup", T("Hazelnut syrup", "Sirope de avellana", "Siwo noazèt"), ["hazelnut-syrup"]], ["soy-milk", T("Soy milk", "Leche de soya", "Lèt soya"), ["soy-milk"]], ["coconut-milk", T("Coconut milk", "Leche de coco", "Lèt kokoye"), ["coconut-milk"]], ["no-wheat-bread", T("Bread made without wheat flour", "Pan hecho sin harina de trigo", "Pen ki fèt san farin ble"), ["no-wheat-bread"]]]) {
  if (!reg(id)) menu.ingredients.push({ id, name, optionIds: oids });
}
if (menu.ingredients.some((i) => i.optionIds === undefined)) for (const i of menu.ingredients) if (i.optionIds === undefined) delete i.optionIds;

// Cuban sandwich family keeps Cuban bread as the recipe; the bread choice is only offered on the items above.
menu.menuVersion = "2026-12-10.6"; menu.updated = TODAY;
for (const i of menu.items) { if (i.id === "cafecito") i.dietary = i.dietary.filter((d) => d !== "nut-free"); if (i.id === "affogato") i.sensitivities = [...new Set([...(i.sensitivities ?? []), "caffeine"])]; }
for (const i of menu.items) if (i.id === "affogato") i.sizes[0].caffeineMg = 64;
writeFileSync(path, JSON.stringify(menu, null, 2) + "\n");
console.log(`${menu.items.length} items, ${menu.modifierGroups.length} option groups, ${menu.categories.length} categories`);
