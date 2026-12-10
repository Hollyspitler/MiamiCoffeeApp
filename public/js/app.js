// Customer menu app. Renders with DOM APIs and textContent only (never innerHTML), so menu text can't
// inject markup. Data: /data/menu.json (built from data/menu.json) + /api/availability (sold out today).
import {
  t, ALLERGENS, DIETS, formatPrice, calorieLabel, priceRange, containsLine, mayContainLine, optionAllergenNote,
  calorieDelta, deltaLabel, defaultSelections, buildTotals, buildSummary, itemState, filterItems, parseQuery, isEstimated,
  dietItems, dairyFreeSwaps, todaysSpecial,
} from "./menu-core.js";
import { h, add, clear } from "./dom.js";

const state = {
  lang: pickLang(), menu: null, live: {}, liveStale: false, special: null, tab: "home",
  filters: { categoryId: null, diet: [], allergenFree: [], temp: null, caffeine: null, maxCal: null }, query: "",
  installEvent: null, lastFocus: null,
};

function pickLang() {
  const saved = localStorage.getItem("lang");
  if (saved === "en" || saved === "es") return saved;
  return (navigator.language ?? "en").toLowerCase().startsWith("es") ? "es" : "en";
}
const s = () => t(state.lang);
const $ = (id) => document.getElementById(id);

// ---------- data ----------
async function loadMenu() {
  try {
    const res = await fetch("/data/menu.json");
    if (!res.ok) throw new Error(String(res.status));
    state.menu = await res.json();
  } catch {
    clear($("menu-list")).append(h("p", { class: "notice" }, s().menuError));
    return;
  }
  render();
  loadAvailability();
}

async function loadAvailability() {
  try {
    const res = await fetch("/api/availability", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    state.live = body.items ?? {};
    state.special = body.special ?? null;
    state.liveStale = res.headers.get("X-From-Cache") === "1";
  } catch {
    state.liveStale = true;
  }
  renderBanners();
  renderMenu();
  renderHome();
  if (state.tab === "search") renderResults();
}

// ---------- rendering ----------
function render() {
  document.documentElement.lang = state.lang;
  document.title = `${s().appName} — ${s().menu}`;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const v = s()[el.dataset.i18n];
    if (typeof v === "string") el.textContent = v;
  }
  const other = state.lang === "en" ? "es" : "en";
  const btn = $("lang-btn");
  btn.textContent = t(state.lang).language;
  btn.lang = other;
  btn.setAttribute("aria-label", t(state.lang).languageLabel);
  $("q").placeholder = s().searchPlaceholder;
  renderHome();
  if (!state.menu) return;
  renderMenu();
  renderFilters();
  renderResults();
  renderInfo();
  renderBanners();
}

function categories() {
  return [...state.menu.categories].sort((a, b) => a.order - b.order);
}

function renderMenu() {
  if (!state.menu) return;
  const nav = clear($("cat-nav")), list = clear($("menu-list"));
  for (const c of categories()) {
    const items = state.menu.items.filter((it) => it.categoryId === c.id && itemState(it, state.live) !== "hidden");
    if (!items.length) continue;
    nav.append(h("a", { href: `#cat-${c.id}`, class: "pill", onclick: (e) => { e.preventDefault(); scrollToCategory(c.id); } }, c.name[state.lang]));
    list.append(h("section", { class: "category", id: `cat-${c.id}`, "aria-labelledby": `cat-h-${c.id}` },
      h("h2", { id: `cat-h-${c.id}`, class: "category-title" }, c.name[state.lang]),
      h("div", { class: "cards" }, items.map((it) => card(it)))));
  }
  // Diet sections, built from each item's tags so they always match the menu.
  const visible = (it) => itemState(it, state.live) !== "hidden";
  const dietSection = (id, title, note, groups) => {
    if (!groups.some((g) => g.items.length)) return;
    nav.append(h("a", { href: `#cat-${id}`, class: "pill pill-diet", onclick: (e) => { e.preventDefault(); scrollToCategory(id); } }, title));
    list.append(h("section", { class: "category diet-section", id: `cat-${id}`, "aria-labelledby": `cat-h-${id}` },
      h("h2", { id: `cat-h-${id}`, class: "category-title" }, title),
      h("p", { class: "section-note" }, note),
      groups.filter((g) => g.items.length).map((g) => [
        g.title ? h("h3", { class: "subsection-title" }, g.title) : null,
        h("div", { class: "cards" }, g.items.map((it) => card(it, null, `${id}${g.key}`, g.swaps?.(it)))),
      ])));
  };
  const swapItems = state.menu.items.filter((it) => visible(it) && dairyFreeSwaps(state.menu, it, state.lang).length);
  dietSection("dairy-free", s().dfSection, s().dfNote, [
    { key: "", title: swapItems.length ? s().dfAsMade : null, items: dietItems(state.menu, "dairy-free").filter(visible) },
    { key: "-swap", title: s().dfSwapTitle, items: swapItems,
      swaps: (it) => s().swapLine.replace("{opts}", dairyFreeSwaps(state.menu, it, state.lang).join(state.lang === "es" ? " o " : " or ")) },
  ]);
  dietSection("gluten-free", s().gfSection, s().gfNote, [{ key: "", title: null, items: dietItems(state.menu, "gluten-free").filter(visible) }]);
}

function scrollToCategory(id) {
  const el = document.getElementById(`cat-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  el.querySelector("h2")?.setAttribute("tabindex", "-1");
  el.querySelector("h2")?.focus({ preventScroll: true });
}

function photo(it, cls = "card-photo") {
  if (!it.photo) return null;
  const file = it.photo.src.replace(/^\/images\/menu\//, "");
  return h("img", {
    class: cls, src: `/img/menu/${file}`, alt: it.photo.alt[state.lang], width: it.photo.width, height: it.photo.height,
    loading: "lazy", decoding: "async",
  });
}

function sizeLine(it, size) {
  const parts = [size.label[state.lang], formatPrice(size.price, state.lang), `${isEstimated(it) ? "≈ " : ""}${size.calories} Cal`];
  if (size.caffeineMg != null) parts.push(`${size.caffeineMg} ${s().caffeine}`);
  return parts.join(" · ");
}

function card(it, matchSizes = null, ctx = matchSizes ? "r" : "m", note = null) {
  const st = itemState(it, state.live);
  const tags = (it.tags ?? []).map((tg) => h("span", { class: `tag tag-${tg}` }, s().tags[tg] ?? tg));
  if (st === "sold-out") tags.unshift(h("span", { class: "tag tag-soldout" }, s().soldOut));
  if (st === "back-soon") tags.unshift(h("span", { class: "tag tag-soldout" }, s().backSoon));
  const may = mayContainLine(it, state.lang);
  return h("article", { class: `card${st !== "available" ? " is-unavailable" : ""}`, "data-item": it.id, "aria-labelledby": `item-${it.id}-${ctx}` },
    photo(it),
    h("div", { class: "card-body" },
      h("div", { class: "card-head" },
        h("h3", { id: `item-${it.id}-${ctx}`, class: "card-title" }, it.name[state.lang]),
        h("p", { class: "card-price" }, h("span", { class: "price" }, priceRange(it, state.lang)), " · ", h("span", { class: "cal" }, calorieLabel(it, state.lang)))),
      tags.length ? h("p", { class: "tags" }, tags) : null,
      h("p", { class: "card-desc" }, it.description[state.lang]),
      note ? h("p", { class: "swap-note" }, note) : null,
      h("ul", { class: "sizes", "aria-label": s().size }, it.sizes.map((sz) => h("li", {}, sizeLine(it, sz)))),
      matchSizes ? h("p", { class: "qualifies" }, `${s().qualifies}: ${matchSizes.map((sz) => `${sz.label[state.lang]}: ${sz.calories} Cal`).join(", ")}`) : null,
      h("p", { class: "allergens" }, containsLine(it.allergens, state.lang)),
      may ? h("p", { class: "allergens may" }, may) : null,
      // The accessible name starts with the visible label (WCAG 2.5.3) and adds which item.
      h("button", { type: "button", class: "btn-secondary", "aria-label": `${s().details}: ${it.name[state.lang]}`, onclick: (e) => openSheet(it, e.currentTarget) },
        s().details)));
}

// ---------- item sheet ----------
function openSheet(it, opener) {
  state.lastFocus = opener;
  const dlg = $("item-sheet");
  const body = clear($("sheet-body"));
  const groups = new Map(state.menu.modifierGroups.map((g) => [g.id, g]));
  const sel = { size: it.sizes[0].id, options: defaultSelections(state.menu, it) };
  const summary = h("p", { class: "build-summary", role: "status", "aria-live": "polite" });
  const buildAllergens = h("p", { class: "allergens" });
  const update = () => {
    const tot = buildTotals(state.menu, it, sel.size, sel.options);
    summary.textContent = `${s().total}: ${buildSummary(tot, it, state.lang)}`;
    buildAllergens.textContent = containsLine(tot.allergens, state.lang);
    showNutrition();
    for (const el of body.querySelectorAll("[data-delta-for]")) {
      const o = groups.get(el.dataset.group)?.options.find((x) => x.id === el.dataset.deltaFor);
      if (o) el.textContent = optionText(it, o, sel.size);
    }
  };
  const st = itemState(it, state.live);
  const sizeSet = it.sizes.length > 1 ? h("fieldset", { class: "choice" },
    h("legend", {}, s().size),
    h("div", { class: "segmented" }, it.sizes.map((sz, i) => h("label", { class: "seg" },
      h("input", { type: "radio", name: "size", value: sz.id, checked: i === 0, onchange: () => { sel.size = sz.id; update(); } }),
      h("span", {}, `${sz.label[state.lang]} · ${formatPrice(sz.price, state.lang)}`))))) : null;
  const optionSets = (it.modifierGroupIds ?? []).map((gid) => {
    const g = groups.get(gid);
    if (!g) return null;
    const single = g.selection === "single";
    const hint = single ? (g.min > 0 ? s().chooseOne : s().optional) : s().upTo.replace("{n}", g.max);
    const inputs = [];
    if (single && g.min === 0) {
      inputs.push(h("label", { class: "opt" },
        h("input", { type: "radio", name: `g-${gid}`, value: "", checked: !(sel.options[gid] ?? []).length, onchange: () => { sel.options[gid] = []; update(); } }),
        h("span", {}, s().none)));
    }
    for (const o of g.options.filter((x) => x.available !== false)) {
      const checked = (sel.options[gid] ?? []).includes(o.id);
      inputs.push(h("label", { class: "opt" },
        h("input", {
          type: single ? "radio" : "checkbox", name: `g-${gid}`, value: o.id, checked,
          onchange: (e) => {
            if (single) sel.options[gid] = [o.id];
            else {
              const cur = new Set(sel.options[gid] ?? []);
              if (e.target.checked) cur.add(o.id); else cur.delete(o.id);
              if (cur.size > g.max) { e.target.checked = false; cur.delete(o.id); }
              if (cur.size < g.min) { e.target.checked = true; cur.add(o.id); }
              sel.options[gid] = [...cur];
            }
            update();
          },
        }),
        h("span", {}, h("span", { class: "opt-name" }, o.name[state.lang]), " ", h("span", { class: "opt-meta", "data-delta-for": o.id, "data-group": gid }, ""))));
    }
    return h("fieldset", { class: "choice" }, h("legend", {}, `${g.name[state.lang]} `, h("span", { class: "hint" }, `(${hint})`)), inputs);
  });
  // Nutrition for the selected size (base recipe, before options).
  const nutritionSummary = h("summary", {}), nutritionBody = h("tbody", {});
  const nutrition = h("details", { class: "nutrition" }, nutritionSummary, h("table", {}, nutritionBody));
  const showNutrition = () => {
    const sz = it.sizes.find((x) => x.id === sel.size) ?? it.sizes[0];
    const rows = Object.entries(sz.nutrition ?? {}).map(([k, v]) => h("tr", {}, h("th", { scope: "row" }, s().nutrients[k] ?? k), h("td", {}, `${v}${k.endsWith("Mg") ? " mg" : " g"}`)));
    if (sz.sugarG != null) rows.push(h("tr", {}, h("th", { scope: "row" }, s().nutrients.sugarG), h("td", {}, `${sz.sugarG} g`)));
    nutritionSummary.textContent = `${s().nutritionFacts} — ${sz.label[state.lang]}`;
    clear(nutritionBody).append(...rows);
    nutrition.hidden = !rows.length;
  };
  add(body,
    h("div", { class: "sheet-top" },
      h("h2", { id: "sheet-title" }, it.name[state.lang]),
      h("button", { type: "button", class: "close", "aria-label": s().close, onclick: () => dlg.close() }, "✕")),
    photo(it, "sheet-photo"),
    st !== "available" ? h("p", { class: "tag tag-soldout" }, st === "sold-out" ? s().soldOut : s().backSoon) : null,
    h("p", {}, it.description[state.lang]),
    h("p", { class: "cal-line" }, `${priceRange(it, state.lang)} · ${calorieLabel(it, state.lang)}`),
    isEstimated(it) ? h("p", { class: "est-note" }, s().estExplain) : null,
    sizeSet, ...optionSets,
    summary, buildAllergens,
    mayContainLine(it, state.lang) ? h("p", { class: "allergens may" }, mayContainLine(it, state.lang)) : null,
    nutrition,
    h("p", { class: "fine" }, s().fda2));
  update();
  dlg.showModal();
  dlg.querySelector("h2")?.setAttribute("tabindex", "-1");
  dlg.querySelector(".close")?.focus();
}

function optionText(it, o, sizeId) {
  const parts = [];
  if (o.priceDelta) parts.push(`+${formatPrice(o.priceDelta, state.lang)}`);
  const d = deltaLabel(calorieDelta(o, sizeId), state.lang);
  if (d) parts.push(d);
  if (o.caffeineMgDelta) parts.push(`+${o.caffeineMgDelta} ${s().caffeine}`);
  const note = optionAllergenNote(it, o, state.lang);
  if (note) parts.push(note);
  return parts.length ? `· ${parts.join(" · ")}` : "";
}

// ---------- search & filters ----------
function chip(label, pressed, onclick) {
  return h("button", { type: "button", class: "chip", "aria-pressed": String(pressed), onclick }, label);
}

function updateFilterSummary() {
  const f = state.filters;
  const active = (f.categoryId ? 1 : 0) + f.diet.length + f.allergenFree.length + (f.temp ? 1 : 0) + (f.caffeine ? 1 : 0) + (f.maxCal != null ? 1 : 0);
  $("filters-summary").textContent = active ? `${s().filters} (${active})` : s().filters;
}

function renderFilters() {
  const f = state.filters, box = clear($("filters"));
  updateFilterSummary();
  const group = (title, chips) => h("fieldset", { class: "chip-group" }, h("legend", {}, title), h("div", { class: "chips" }, chips));
  const toggle = (key, value) => () => {
    if (Array.isArray(f[key])) f[key] = f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value];
    else f[key] = f[key] === value ? null : value;
    renderFilters(); renderResults();
  };
  const maxSize = Math.max(...state.menu.items.flatMap((it) => it.sizes.map((x) => x.calories)));
  const top = Math.ceil(maxSize / 50) * 50;
  const slider = h("input", {
    type: "range", id: "max-cal", min: 0, max: top, step: 10, value: f.maxCal ?? top,
    "aria-valuetext": f.maxCal == null ? s().anyCal : s().upToCal(f.maxCal),
    oninput: (e) => {
      const v = Number(e.target.value);
      f.maxCal = v >= top ? null : v;
      e.target.setAttribute("aria-valuetext", f.maxCal == null ? s().anyCal : s().upToCal(f.maxCal));
      calOut.textContent = f.maxCal == null ? s().anyCal : s().upToCal(f.maxCal);
      updateFilterSummary();
      renderResults();
    },
  });
  const calOut = h("output", { for: "max-cal", class: "cal-out" }, f.maxCal == null ? s().anyCal : s().upToCal(f.maxCal));
  add(box,
    group(s().category, categories().map((c) => chip(c.name[state.lang], f.categoryId === c.id, toggle("categoryId", c.id)))),
    group(s().diet, DIETS.map((d) => chip(s().diets[d], f.diet.includes(d), toggle("diet", d)))),
    group(s().allergenFree, ALLERGENS.map((a) => chip(s().allergens[a], f.allergenFree.includes(a), toggle("allergenFree", a)))),
    group(s().temperature, ["hot", "iced"].map((x) => chip(s()[x], f.temp === x, toggle("temp", x)))),
    group(s().caffeineFilter, [chip(s().withCaffeine, f.caffeine === "some", toggle("caffeine", "some")), chip(s().noCaffeine, f.caffeine === "none", toggle("caffeine", "none"))]),
    h("div", { class: "slider" }, h("label", { for: "max-cal" }, s().maxCal), slider, calOut),
    h("p", { class: "fine" }, s().dietNote),
    h("button", { type: "button", class: "btn-secondary", onclick: () => { state.filters = { categoryId: null, diet: [], allergenFree: [], temp: null, caffeine: null, maxCal: null }; state.query = ""; $("q").value = ""; renderFilters(); renderResults(); } }, s().clearFilters));
}

function currentFilters() {
  const parsed = state.query.trim() ? parseQuery(state.query) : { diet: [] };
  const f = state.filters;
  return {
    categoryId: f.categoryId, kind: parsed.kind, diet: [...new Set([...f.diet, ...parsed.diet])], allergenFree: f.allergenFree,
    temp: f.temp ?? parsed.temp, caffeine: f.caffeine ?? parsed.caffeine, text: parsed.text,
    maxCal: [f.maxCal, parsed.maxCal].filter((x) => x != null).reduce((a, b) => Math.min(a, b), Infinity),
  };
}

function renderResults() {
  if (!state.menu) return;
  const f = currentFilters();
  if (f.maxCal === Infinity) f.maxCal = null;
  const res = filterItems(state.menu, f, state.live);
  $("result-count").textContent = res.length ? s().results(res.length) : s().noResults;
  const box = clear($("results"));
  box.append(h("div", { class: "cards" }, res.map((r) => card(r.item, f.maxCal != null ? r.sizes : null))));
}

// ---------- home: about Coffee Co. ----------
function specialBanner() {
  const sp = state.menu && todaysSpecial(state.menu, state.special, state.live);
  if (!sp) return null;
  const { item, note } = sp;
  const open = (e) => openSheet(item, e.currentTarget);
  return h("section", { class: "special-banner", "aria-labelledby": "special-h" },
    h("p", { class: "special-label", id: "special-h" }, h("span", { "aria-hidden": "true" }, "☀️ "), s().specialTitle),
    h("h3", { class: "special-name" }, item.name[state.lang]),
    h("p", { class: "special-price" }, priceRange(item, state.lang)),
    h("p", { class: "special-note" }, note?.[state.lang] ?? item.description?.[state.lang] ?? ""),
    h("button", { type: "button", class: "btn-primary", onclick: open, "aria-label": `${s().specialSee}: ${item.name[state.lang]}` }, s().specialSee));
}

function renderHome() {
  const box = clear($("home-body"));
  const block = (icon, title, ...body) => h("section", { class: "home-block" },
    h("h3", {}, h("span", { class: "home-icon", "aria-hidden": "true" }, icon), title), ...body);
  add(box,
    specialBanner(),
    h("p", { class: "home-intro" }, s().aboutIntro),
    block("🌴", s().cultureTitle, h("p", {}, s().cultureBody)),
    block("🥑", s().freshTitle, h("p", {}, s().freshBody)),
    block("💚", s().allergyTitle, h("p", {}, s().allergyBody), h("p", { class: "fine" }, s().allergyFine)),
    block("🕕", s().hoursTitle, h("p", {}, s().hoursDays), h("p", { class: "home-hours" }, s().hoursBody), h("p", { class: "fine" }, s().hoursClosed)),
    h("p", { class: "home-actions" },
      h("a", { href: "#menu", class: "btn-primary" }, s().seeMenu),
      h("a", { href: "#search", class: "btn-secondary" }, s().findFood)));
}

// ---------- info ----------
function renderInfo() {
  const box = clear($("info-body"));
  const installBtn = state.installEvent ? h("button", { type: "button", class: "btn-primary", onclick: install }, s().installBtn) : null;
  add(box,
    h("section", { class: "info-block" }, h("h3", {}, s().pricesTitle), h("p", {}, s().taxLine)),
    h("section", { class: "info-block" }, h("h3", {}, s().nutritionTitle), h("p", {}, s().fda1), h("p", {}, s().fda2), h("p", {}, s().estExplain)),
    h("section", { class: "info-block" }, h("h3", {}, s().allergensTitle), h("p", {}, s().allergenNotice), h("p", {}, s().dietNote)),
    h("section", { class: "info-block" }, h("h3", {}, s().installTitle), installBtn ?? h("p", {}, isIos() ? s().installIos : s().installOther)),
    h("section", { class: "info-block" }, h("h3", {}, s().sourcesTitle), h("p", {}, s().usda),
      h("p", { class: "fine" }, `${s().menuVersion}: ${state.menu.menuVersion}`)),
    h("p", { class: "staff-link" }, h("a", { href: "/console/" }, s().staffLink)));
}

// ---------- banners: offline, stale availability, update, install hint ----------
const banners = { update: null };
function renderBanners() {
  const box = clear($("banners"));
  if (!navigator.onLine) box.append(h("p", { class: "banner" }, s().offline));
  if (state.liveStale) box.append(h("p", { class: "banner" }, s().availabilityStale));
  if (banners.update) box.append(h("button", { type: "button", class: "banner banner-action", onclick: applyUpdate }, s().updated));
  if (isIos() && !isStandalone() && !localStorage.getItem("iosHintDismissed")) {
    box.append(h("p", { class: "banner banner-hint" }, s().installIos, " ",
      h("button", { type: "button", class: "link-btn", onclick: () => { localStorage.setItem("iosHintDismissed", "1"); renderBanners(); } }, s().dismiss)));
  }
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

async function install() {
  const ev = state.installEvent;
  if (!ev) return;
  state.installEvent = null;
  ev.prompt();
  await ev.userChoice.catch(() => {});
  renderInfo();
}

function applyUpdate() {
  banners.update?.postMessage({ type: "SKIP_WAITING" });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    const waiting = (w) => { if (w && navigator.serviceWorker.controller) { banners.update = w; renderBanners(); } };
    waiting(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => { if (w.state === "installed") waiting(w); });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (banners.update && !reloading) { reloading = true; location.reload(); }
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  } catch {
    // No service worker (private mode, old browser): the app still works from the network.
  }
}

// ---------- tabs ----------
function showTab(tab, { focus = true } = {}) {
  state.tab = tab;
  for (const v of ["home", "menu", "search", "info"]) $(`view-${v}`).hidden = v !== tab;
  for (const a of document.querySelectorAll(".tab")) {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  if (tab === "search") renderResults();
  if (focus) $(`view-${tab}`).querySelector("h2")?.focus?.();
}

function route() {
  const hash = location.hash.slice(1);
  // Home is the first page people see; #menu, #drinks and #food (app shortcuts) open the menu.
  if (hash === "" || hash === "home") return showTab("home", { focus: hash === "home" });
  if (hash === "search" || hash === "info") return showTab(hash);
  showTab("menu", { focus: false });
  if (!state.menu) return;
  if (hash === "drinks") scrollToCategory(categories().find((c) => c.id !== "food")?.id);
  else if (hash === "food") scrollToCategory("food");
}

// ---------- start ----------
$("lang-btn").addEventListener("click", () => {
  state.lang = state.lang === "en" ? "es" : "en";
  localStorage.setItem("lang", state.lang);
  render();
});
$("q").addEventListener("input", (e) => { state.query = e.target.value; renderResults(); });
$("search-form").addEventListener("submit", (e) => { e.preventDefault(); $("q").blur(); });
$("item-sheet").addEventListener("close", () => state.lastFocus?.focus());
$("item-sheet").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
for (const v of ["home", "menu", "search", "info"]) $(`view-${v}`).querySelector("h2")?.setAttribute("tabindex", "-1");
window.addEventListener("hashchange", route);
window.addEventListener("online", () => { renderBanners(); loadAvailability(); });
window.addEventListener("offline", renderBanners);
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.installEvent = e; if (state.menu) renderInfo(); });
setInterval(() => { if (document.visibilityState === "visible" && navigator.onLine) loadAvailability(); }, 60_000);

render();
await loadMenu();
route();
registerServiceWorker();
