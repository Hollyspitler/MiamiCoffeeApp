// Customer site: Home, Menu, Ask (concierge), Visit, More (Search, Our story, Catering, Cafecito Club, Allergy card,
// Info, For café owners). Renders with DOM APIs and textContent only (never innerHTML), so menu text can't inject
// markup. Data: /data/menu.json, /data/site.json, /data/team.json (built from the repo) + /api/availability (sold out).
// Allergy Safe Mode is saved only in this browser's localStorage ("allergySafe"); nothing about it is ever sent.
import {
  t, LANGS, ALLERGENS, SENSITIVITIES, AVOIDABLE, AVOID_GROUPS, itemHas, otherContainsLine, otherMayLine, DIETS, formatPrice, calorieLabel, priceRange, containsLine, mayContainLine, optionAllergenNote,
  calorieDelta, deltaLabel, defaultSelections, buildTotals, buildSummary, itemState, filterItems, parseQuery, isEstimated,
  dietItems, dairyFreeSwaps, itemText, itemTextLang, allergyCheck, swapNames, groupsById,
  todaysSpecial as ownerSpecial, weatherPick,
} from "./menu-core.js";
import { openStatus, formatTime, todaysSpecial, savings, mapsLink, DAYS, hoursGroups } from "./site-core.js";
import { answer as conciergeAnswer } from "./concierge.js";
import { st, ownersLang } from "./site-strings.js";
import { xs } from "./extras-strings.js";
import { h, add, clear } from "./dom.js";
import { lab } from "./lab-strings.js";
import * as recall from "./recall-core.js";

const VIEWS = ["home", "menu", "search", "ask", "visit", "story", "catering", "club", "allergy-card", "owners", "demo", "extra", "tools", "more", "info"];
const TAB_OF = { home: "home", menu: "menu", search: "menu", ask: "ask", visit: "visit" }; // everything else → "more"

const state = {
  lang: pickLang(), menu: null, site: null, team: [], live: {}, liveStale: false, special: null, tab: "home",
  filters: { categoryId: null, diet: [], allergenFree: [], temp: null, caffeine: null, maxCal: null }, query: "",
  installEvent: null, lastFocus: null, allergy: loadAllergy(), chat: [], weather: null, baseMenu: null,
};

function pickLang() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (LANGS.includes(fromUrl)) return fromUrl;
  const saved = localStorage.getItem("lang");
  if (LANGS.includes(saved)) return saved;
  const nav = (navigator.language ?? "en").toLowerCase();
  return nav.startsWith("es") ? "es" : nav.startsWith("ht") ? "ht" : "en";
}
function loadAllergy() {
  try {
    const v = JSON.parse(localStorage.getItem("allergySafe") ?? "null");
    if (v && Array.isArray(v.avoid)) return { on: Boolean(v.on), avoid: v.avoid.filter((a) => AVOIDABLE.includes(a)) };
  } catch { /* corrupted value: start fresh */ }
  return { on: false, avoid: [] };
}
function saveAllergy() { localStorage.setItem("allergySafe", JSON.stringify(state.allergy)); }
const avoid = () => (state.allergy.on ? state.allergy.avoid : []);

const s = () => t(state.lang);
const ss = () => st(state.lang);
const $ = (id) => document.getElementById(id);
const words = (ids, lang = state.lang) => listJoin(ids.map((a) => t(lang).allergens[a] ?? a), lang);
function listJoin(xs, lang = state.lang, or = false) {
  const j = { en: [" and ", " or "], es: [" y ", " o "], ht: [" ak ", " oswa "] }[lang] ?? [" and ", " or "];
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")}${j[or ? 1 : 0]}${xs.at(-1)}`;
}
// Item text with lang="en" when Haitian Creole falls back to English.
const itxt = (obj) => itemText(obj, state.lang);
const ilang = (obj) => (itemTextLang(obj, state.lang) !== state.lang ? "en" : null);

// ---------- data ----------
async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
async function loadData() {
  const [menu, site, team] = await Promise.allSettled([getJson("/data/menu.json"), getJson("/data/site.json"), getJson("/data/team.json")]);
  state.site = site.status === "fulfilled" ? site.value : { hours: {}, menuguard: { plans: [] } };
  state.team = team.status === "fulfilled" ? team.value : [];
  if (menu.status !== "fulfilled") {
    clear($("menu-list")).append(h("p", { class: "notice" }, s().menuError));
    renderPages();
    return;
  }
  state.baseMenu = menu.value;
  state.menu = sandboxMenu() ?? menu.value;
  render();
  runRecallCheck();
  loadAvailability();
}

// A newer /data/menu.json (the service worker refreshes it in the background) is picked up when the app comes back to the front.
async function refreshMenu() {
  try {
    const m = await getJson("/data/menu.json");
    if (state.baseMenu && m.menuVersion !== state.baseMenu.menuVersion) { state.baseMenu = m; state.menu = sandboxMenu() ?? m; render(); runRecallCheck(); }
  } catch { /* offline: keep what we have */ }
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
function lookup(obj, path) { return path.split(".").reduce((o, k) => o?.[k], obj); }
function render() {
  document.documentElement.lang = state.lang;
  document.title = `${s().appName} · ${ss().footerTag}`;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const v = s()[el.dataset.i18n];
    if (typeof v === "string") el.textContent = v;
  }
  for (const el of document.querySelectorAll("[data-s]")) {
    const v = lookup(ss(), el.dataset.s);
    if (typeof v === "string") el.textContent = v;
  }
  $("lang-select").value = state.lang;
  $("q").placeholder = s().searchPlaceholder;
  renderAllergyStrip();
  renderBanners();
  if (!state.site) return; // first paint: wait for the data, so pages appear once, complete (no layout shift)
  renderPages();
  if (!state.menu) return;
  renderMenu();
  renderFilters();
  renderResults();
  renderInfo();
  renderBanners();
}
function renderPages() {
  if (state.tab === "demo") renderDemoView(); // loaded only when the demo page is open
  renderHome(); renderVisit(); renderStory(); renderCatering(); renderClub(); renderCard(); renderOwners(); renderMore(); renderAsk(); renderFooter();
}

function categories() {
  return [...state.menu.categories].sort((a, b) => a.order - b.order);
}

// ---------- Allergy Safe Mode ----------
function renderAllergyStrip() {
  const sw = $("allergy-switch"), on = state.allergy.on && state.allergy.avoid.length > 0;
  sw.setAttribute("aria-checked", String(on));
  $("allergy-switch-label").textContent = ss().allergyToggle;
  const box = clear($("allergy-summary"));
  if (on) {
    add(box,
      h("span", { class: "allergy-list" }, words(state.allergy.avoid)),
      h("button", { type: "button", class: "link-btn", onclick: openPicker }, ss().allergyEdit),
      h("a", { href: "#allergy-card", class: "link-btn" }, ss().allergyCardLink));
  }
  document.body.classList.toggle("allergy-on", on);
}

function openPicker() {
  const dlg = $("allergy-picker"), form = clear($("picker-form"));
  const chosen = new Set(state.allergy.avoid);
  const msg = h("p", { class: "form-msg", role: "status", "aria-live": "polite" });
  add(form,
    h("div", { class: "sheet-top" },
      h("h2", { id: "picker-title" }, ss().pickerTitle),
      h("button", { type: "button", class: "close", "aria-label": s().close, onclick: () => dlg.close() }, "✕")),
    h("p", { class: "fine" }, ss().pickerNote),
    h("label", { class: "picker-search", for: "picker-search" }, s().sens.search),
    h("input", { type: "search", id: "picker-search", autocomplete: "off", maxlength: 40, oninput: (e) => filterPicker(e.target.value) }),
    ...AVOID_GROUPS.map((g) => pickerGroup(s().sens[{ major: "groupMajor", other: "groupOther", fruits: "groupFruits", additives: "groupAdditives" }[g.id]], g.ids, chosen, g.id === "other" ? s().sens.groupOtherNote : null, g.id !== "major")),
    msg,
    h("div", { class: "form-actions" },
      h("button", { type: "button", class: "btn-primary", onclick: () => {
        if (!chosen.size) { msg.textContent = ss().pickerNeedOne; return; }
        state.allergy = { on: true, avoid: AVOIDABLE.filter((a) => chosen.has(a)) };
        saveAllergy(); dlg.close(); render();
      } }, ss().pickerOn),
      state.allergy.on ? h("button", { type: "button", class: "btn-secondary", onclick: () => { state.allergy = { ...state.allergy, on: false }; saveAllergy(); dlg.close(); render(); } }, ss().pickerOff) : null));
  state.lastFocus = document.activeElement;
  dlg.showModal();
  dlg.querySelector(".allergen-group input[type=checkbox]")?.focus();
}
// One labelled group of checkboxes in the picker: the nine FDA major allergens first, then the second group.
function pickerGroup(title, ids, chosen, note, collapsible = false) {
  const hints = s().sens.hints;
  const count = () => ids.filter((a) => chosen.has(a)).length;
  let counter = null;
  const grid = h("div", { class: "allergen-grid" }, ids.map((a) => h("label", { class: "allergen-opt", "data-allergen": a },
    h("input", { type: "checkbox", value: a, checked: chosen.has(a), onchange: (e) => { if (e.target.checked) chosen.add(a); else chosen.delete(a); if (counter) counter.textContent = count() ? ` (${count()})` : ""; } }),
    h("span", {}, cap(s().allergens[a]), hints[a] && collapsible ? h("small", { class: "allergen-hint" }, ` (${hints[a]})`) : null))));
  if (!collapsible) return h("fieldset", { class: "allergen-group" }, h("legend", { class: "allergen-group-title" }, title), note ? h("p", { class: "fine" }, note) : null, grid);
  // The long groups fold away so the sheet stays short on a phone; a group with a choice in it starts open.
  counter = h("span", { class: "allergen-count" }, count() ? ` (${count()})` : "");
  return h("details", { class: "allergen-group allergen-details", "data-group": ids[0], open: count() > 0 }, h("summary", { class: "allergen-group-title" }, title, counter), note ? h("p", { class: "fine" }, note) : null, grid);
}
// Picker search: shows only matching options (name or hint) and opens the groups that have a match.
function filterPicker(q) {
  const needle = q.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const dlg = $("allergy-picker");
  for (const lab of dlg.querySelectorAll("label.allergen-opt")) {
    const hit = !needle || lab.textContent.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").includes(needle);
    lab.hidden = !hit;
  }
  for (const f of dlg.querySelectorAll("fieldset.allergen-group")) f.hidden = ![...f.querySelectorAll("label.allergen-opt")].some((l) => !l.hidden);
  for (const d of dlg.querySelectorAll("details.allergen-details")) {
    const any = [...d.querySelectorAll("label.allergen-opt")].some((l) => !l.hidden);
    d.hidden = !any;
    if (needle && any) d.open = true;
  }
}
const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);

// The allergy lines for one item card or sheet (only when Allergy Safe Mode is on).
function allergyLines(it) {
  const A = avoid();
  if (!A.length) return null;
  const chk = allergyCheck(state.menu, it, A);
  const groups = groupsById(state.menu);
  const lines = [];
  if (chk.status === "ok" || chk.status === "ask" || chk.status === "swap") {
    const absent = A.filter((a) => !chk.base.includes(a));
    if (absent.length && !chk.base.length) lines.push(h("p", { class: "al al-ok" }, ss().stOk(words(absent))));
  }
  for (const sw of chk.swaps) {
    const names = swapNames(state.menu, sw, state.lang);
    const what = chk.base.length ? chk.base : A.filter((a) => itemHas(groups.get(sw.groupId)?.options.find((o) => o.id === groups.get(sw.groupId)?.defaultOptionId) ?? {}).includes(a));
    if (names.length) lines.push(h("p", { class: "al al-swap" }, ss().stSwap(listJoin(names, state.lang, true), words(what))));
  }
  if (chk.avoidOptions.length) {
    const names = chk.avoidOptions.map((o) => `${itxt(groups.get(o.groupId)?.options.find((x) => x.id === o.optionId)?.name)} (${words(o.allergens)})`);
    lines.push(h("p", { class: "al al-avoid" }, ss().stAvoid(names.join(", "))));
  }
  if (chk.mayContain.length) lines.push(h("p", { class: "al al-ask" }, h("span", { "aria-hidden": "true" }, "⚠ "), ss().stAsk(words(chk.mayContain))));
  for (const o of chk.askOptions ?? []) {
    lines.push(h("p", { class: "al al-ask" }, h("span", { "aria-hidden": "true" }, "⚠ "), s().sens.optionMay(itxt(groups.get(o.groupId)?.options.find((x) => x.id === o.optionId)?.name), words(o.allergens))));
  }
  lines.push(h("p", { class: "al al-review" }, it.allergensReviewed ? ss().reviewed(it.allergensReviewed.date) : ss().notReviewed));
  return h("div", { class: `allergy-box status-${chk.status}` }, lines);
}
const hiddenByAllergy = (it) => avoid().length > 0 && allergyCheck(state.menu, it, avoid()).status === "contains";

function renderMenu() {
  if (!state.menu) return;
  const nav = clear($("cat-nav")), list = clear($("menu-list")), note = clear($("menu-allergy"));
  const visible = (it) => itemState(it, state.live) !== "hidden" && !hiddenByAllergy(it);
  if (avoid().length) {
    const hidden = state.menu.items.filter((it) => itemState(it, state.live) !== "hidden" && hiddenByAllergy(it)).length;
    add(note, h("div", { class: "allergy-note" },
      h("p", { class: "allergy-note-title" }, ss().modeOn(words(avoid()))),
      hidden ? h("p", {}, ss().hiddenCount(hidden, listJoin(avoid().map((a) => s().allergens[a]), state.lang, true))) : null,
      h("p", { class: "fine" }, ss().tellStaff),
      h("p", { class: "allergy-note-actions" },
        h("button", { type: "button", class: "btn-secondary", onclick: openPicker }, ss().allergyEdit),
        h("a", { href: "#allergy-card", class: "btn-secondary" }, ss().allergyCardLink))));
  }
  for (const c of categories()) {
    const items = state.menu.items.filter((it) => it.categoryId === c.id && visible(it));
    if (!items.length) continue;
    nav.append(h("a", { href: `#cat-${c.id}`, class: "pill", lang: ilang(c.name), onclick: (e) => { e.preventDefault(); scrollToCategory(c.id); } }, itxt(c.name)));
    list.append(h("section", { class: "category", id: `cat-${c.id}`, "aria-labelledby": `cat-h-${c.id}` },
      h("h2", { id: `cat-h-${c.id}`, class: "category-title", lang: ilang(c.name) }, itxt(c.name)),
      h("div", { class: "cards" }, items.map((it) => card(it)))));
  }
  // Diet sections, built from each item's tags so they always match the menu.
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
      swaps: (it) => s().swapLine.replace("{opts}", dairyFreeSwaps(state.menu, it, state.lang).join(state.lang === "es" ? " o " : state.lang === "ht" ? " oswa " : " or ")) },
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

// A menu picture: a real photo goes through the Netlify Image CDN; an original SVG illustration is served as is, with a visible
// "Illustration · real photo coming" label (docs/placeholders.md lists every picture to replace with a real photo).
function photo(it, cls = "card-photo") {
  if (!it.photo) return null;
  const file = it.photo.src.replace(/^\/images\/menu\//, "");
  const img = h("img", {
    class: cls, src: file.endsWith(".svg") ? it.photo.src : `/img/menu/${file}`, alt: itxt(it.photo.alt), width: it.photo.width, height: it.photo.height,
    loading: "lazy", decoding: "async",
  });
  if (!it.photo.illustration) return img;
  return h("figure", { class: `ph card-fig ${cls}-fig` }, img, h("figcaption", { class: "ph-label" }, ss().illustrationLabel));
}

function sizeLine(it, size) {
  const parts = [itxt(size.label), formatPrice(size.price, state.lang), `${isEstimated(it) ? "≈ " : ""}${size.calories} Cal`];
  if (size.caffeineMg != null) parts.push(`${size.caffeineMg} ${s().caffeine}`);
  return parts.join(" · ");
}

function card(it, matchSizes = null, ctx = matchSizes ? "r" : "m", note = null) {
  const st0 = itemState(it, state.live);
  const tags = (it.tags ?? []).map((tg) => h("span", { class: `tag tag-${tg}` }, s().tags[tg] ?? tg));
  if (st0 === "sold-out") tags.unshift(h("span", { class: "tag tag-soldout" }, s().soldOut));
  if (st0 === "back-soon") tags.unshift(h("span", { class: "tag tag-soldout" }, s().backSoon));
  const may = mayContainLine(it, state.lang);
  return h("article", { class: `card${st0 !== "available" ? " is-unavailable" : ""}`, "data-item": it.id, "aria-labelledby": `item-${it.id}-${ctx}` },
    photo(it),
    h("div", { class: "card-body" },
      h("div", { class: "card-head" },
        h("h3", { id: `item-${it.id}-${ctx}`, class: "card-title", lang: ilang(it.name) }, itxt(it.name)),
        h("p", { class: "card-price" }, h("span", { class: "price" }, priceRange(it, state.lang)), " · ", h("span", { class: "cal" }, calorieLabel(it, state.lang)))),
      tags.length ? h("p", { class: "tags" }, tags) : null,
      h("p", { class: "card-desc", lang: ilang(it.description) }, itxt(it.description)),
      note ? h("p", { class: "swap-note" }, note) : null,
      h("ul", { class: "sizes", "aria-label": s().size }, it.sizes.map((sz) => h("li", {}, sizeLine(it, sz)))),
      matchSizes ? h("p", { class: "qualifies" }, `${s().qualifies}: ${matchSizes.map((sz) => `${itxt(sz.label)}: ${sz.calories} Cal`).join(", ")}`) : null,
      h("p", { class: "allergens" }, containsLine(it.allergens, state.lang)),
      may ? h("p", { class: "allergens may" }, may) : null,
      otherContainsLine(it, state.lang) ? h("p", { class: "allergens other" }, otherContainsLine(it, state.lang)) : null,
      otherMayLine(it, state.lang) ? h("p", { class: "allergens may other-may" }, otherMayLine(it, state.lang)) : null,
      allergyLines(it),
      // The accessible name starts with the visible label (WCAG 2.5.3) and adds which item.
      h("button", { type: "button", class: "btn-secondary", "aria-label": `${s().details}: ${itxt(it.name)}`, onclick: (e) => openSheet(it, e.currentTarget) },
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
  const buildWarn = h("p", { class: "al al-ask build-warn", role: "status" });
  const update = () => {
    const tot = buildTotals(state.menu, it, sel.size, sel.options);
    summary.textContent = `${s().total}: ${buildSummary(tot, it, state.lang)}`;
    buildAllergens.textContent = [containsLine(tot.allergens, state.lang),
      tot.sensitivities.length ? s().sens.otherContains(words(tot.sensitivities)) : "",
      tot.mayContain.filter((a) => !(it.mayContain ?? []).includes(a)).length ? `${s().mayContain}: ${words(tot.mayContain.filter((a) => !(it.mayContain ?? []).includes(a)))}.` : "",
      tot.maySensitivities.length ? s().sens.otherMay(words(tot.maySensitivities)) : ""].filter(Boolean).join(" ");
    const bad = [...tot.allergens, ...tot.sensitivities].filter((a) => avoid().includes(a));
    buildWarn.textContent = bad.length ? `⚠ ${ss().buildHas(words(bad))}` : "";
    buildWarn.hidden = !bad.length;
    showNutrition();
    for (const el of body.querySelectorAll("[data-delta-for]")) {
      const o = groups.get(el.dataset.group)?.options.find((x) => x.id === el.dataset.deltaFor);
      if (o) el.textContent = optionText(it, o, sel.size);
    }
  };
  const st0 = itemState(it, state.live);
  const sizeSet = it.sizes.length > 1 ? h("fieldset", { class: "choice" },
    h("legend", {}, s().size),
    h("div", { class: "segmented" }, it.sizes.map((sz, i) => h("label", { class: "seg" },
      h("input", { type: "radio", name: "size", value: sz.id, checked: i === 0, onchange: () => { sel.size = sz.id; update(); } }),
      h("span", {}, `${itxt(sz.label)} · ${formatPrice(sz.price, state.lang)}`))))) : null;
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
      const hits = itemHas(o).filter((a) => avoid().includes(a));
      const maybe = [...(o.mayContain ?? []), ...(o.mayContainSensitivities ?? [])].filter((a) => avoid().includes(a) && !hits.includes(a));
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
        h("span", {}, h("span", { class: "opt-name", lang: ilang(o.name) }, itxt(o.name)), " ",
          h("span", { class: "opt-meta", "data-delta-for": o.id, "data-group": gid }, ""),
          hits.length ? h("span", { class: "opt-warn" }, ` ⚠ ${ss().optionHas(words(hits))}`) : null,
          maybe.length ? h("span", { class: "opt-warn" }, ` ⚠ ${s().sens.mayWord} ${words(maybe)}`) : null)));
    }
    return h("fieldset", { class: "choice" }, h("legend", {}, `${itxt(g.name)} `, h("span", { class: "hint" }, `(${hint})`)), inputs);
  });
  // Nutrition for the selected size (base recipe, before options).
  const nutritionSummary = h("summary", {}), nutritionBody = h("tbody", {});
  const nutrition = h("details", { class: "nutrition" }, nutritionSummary, h("table", {}, nutritionBody));
  const showNutrition = () => {
    const sz = it.sizes.find((x) => x.id === sel.size) ?? it.sizes[0];
    const rows = Object.entries(sz.nutrition ?? {}).map(([k, v]) => h("tr", {}, h("th", { scope: "row" }, s().nutrients[k] ?? k), h("td", {}, `${v}${k.endsWith("Mg") ? " mg" : " g"}`)));
    if (sz.sugarG != null) rows.push(h("tr", {}, h("th", { scope: "row" }, s().nutrients.sugarG), h("td", {}, `${sz.sugarG} g`)));
    nutritionSummary.textContent = `${s().nutritionFacts} — ${itxt(sz.label)}`;
    clear(nutritionBody).append(...rows);
    nutrition.hidden = !rows.length;
  };
  add(body,
    h("div", { class: "sheet-top" },
      h("h2", { id: "sheet-title", lang: ilang(it.name) }, itxt(it.name)),
      h("button", { type: "button", class: "close", "aria-label": s().close, onclick: () => dlg.close() }, "✕")),
    photo(it, "sheet-photo"),
    st0 !== "available" ? h("p", { class: "tag tag-soldout" }, st0 === "sold-out" ? s().soldOut : s().backSoon) : null,
    h("p", { lang: ilang(it.description) }, itxt(it.description)),
    h("p", { class: "cal-line" }, `${priceRange(it, state.lang)} · ${calorieLabel(it, state.lang)}`),
    saveButton(it),
    isEstimated(it) ? h("p", { class: "est-note" }, s().estExplain) : null,
    allergyLines(it),
    sizeSet, ...optionSets,
    summary, buildAllergens, buildWarn,
    mayContainLine(it, state.lang) ? h("p", { class: "allergens may" }, mayContainLine(it, state.lang)) : null,
    nutrition,
    h("p", { class: "fine" }, s().fda2));
  update();
  dlg.showModal();
  dlg.querySelector("h2")?.setAttribute("tabindex", "-1");
  dlg.querySelector(".close")?.focus();
}

function saveButton(it) {
  const R = lab(state.lang).recall, name = itxt(it.name);
  const btn = h("button", { type: "button", class: "btn-secondary save-btn", id: "save-item", "aria-pressed": "false" });
  const wrap = h("div", { class: "save-wrap" }, btn);
  const paint = () => {
    const on = recall.savedIds(localStorage).includes(it.id);
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = `${on ? "♥" : "♡"} ${on ? R.saved : R.save}`;
    btn.setAttribute("aria-label", on ? R.savedLabel(name) : R.saveLabel(name));
    wrap.querySelector(".recall-optin")?.remove();
    if (on) wrap.append(recallOptIn(paint));
  };
  btn.addEventListener("click", () => { try { recall.toggleSaved(localStorage, state.menu, it.id); } catch { /* storage blocked */ } paint(); });
  paint();
  return wrap;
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
    group(s().category, categories().map((c) => chip(itxt(c.name), f.categoryId === c.id, toggle("categoryId", c.id)))),
    group(s().diet, DIETS.map((d) => chip(s().diets[d], f.diet.includes(d), toggle("diet", d)))),
    group(s().allergenFree, ALLERGENS.map((a) => chip(s().allergens[a], f.allergenFree.includes(a), toggle("allergenFree", a)))),
    ...AVOID_GROUPS.slice(1).map((g) => group(`${s().allergenFree}: ${s().sens[{ other: "groupOther", fruits: "groupFruits", additives: "groupAdditives" }[g.id]]}`, g.ids.map((a) => chip(s().allergens[a], f.allergenFree.includes(a), toggle("allergenFree", a))))),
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
  const res = filterItems(state.menu, f, state.live).filter((r) => !hiddenByAllergy(r.item));
  $("result-count").textContent = res.length ? s().results(res.length) : s().noResults;
  const box = clear($("results"));
  box.append(h("div", { class: "cards" }, res.map((r) => card(r.item, f.maxCal != null ? r.sizes : null))));
}

// ---------- shared page pieces ----------
function placeholderImg(name, cls = "ph-img") {
  return h("figure", { class: `ph ${cls}` },
    h("img", { src: `/images/placeholders/${name}.svg`, alt: "", width: 1200, height: 900, decoding: "async", loading: name === "hero" ? "eager" : "lazy" }),
    h("figcaption", { class: "ph-label" }, ss().illustrationLabel));
}
function openLabel() {
  const site = state.site;
  if (!site?.hours || !Object.keys(site.hours).length) return null;
  const o = openStatus(site.hours);
  const L = ss();
  const text = o.open ? L.openNow(formatTime(o.closesAt, state.lang))
    : o.opensAt ? (o.opensDay && o.opensDay !== openStatusDay() ? L.closedOpensDay(L.days[o.opensDay], formatTime(o.opensAt, state.lang)) : L.closedOpens(formatTime(o.opensAt, state.lang)))
    : L.closed;
  return h("p", { class: `open-label ${o.open ? "is-open" : "is-closed"}` },
    h("span", { class: "dot", "aria-hidden": "true" }), text,
    site.hoursConfirmed ? null : h("span", { class: "tbd" }, ` · ${L.hoursTbd}`));
}
const openStatusDay = () => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(new Date()).toLowerCase().slice(0, 3);
function hoursText(short = false) {
  const site = state.site, L = ss();
  if (!site?.hours) return "";
  const day = (d) => (short ? L.daysShort[d] : L.days[d]);
  return hoursGroups(site.hours).map(({ days, ranges }) => {
    const label = days.length === 1 ? day(days[0]) : `${day(days[0])}–${day(days.at(-1))}`;
    return `${label} ${ranges.map(([a, b]) => `${formatTime(a, state.lang)} – ${formatTime(b, state.lang)}`).join(", ") || L.closed}`;
  }).join("; ");
}

// Forms compose an email to the café (no server stores customer data). Without an address set, they say so.
function mailForm({ id, fields, to, subject, submitLabel }) {
  const L = ss(), msg = h("p", { class: "form-msg", role: "status", "aria-live": "polite" });
  const form = h("form", { class: "card form-card", id, novalidate: true },
    fields.map((f) => h("div", { class: "field" },
      h("label", { for: `${id}-${f.name}` }, f.label),
      f.type === "textarea"
        ? h("textarea", { id: `${id}-${f.name}`, name: f.name, rows: 3 })
        : h("input", { id: `${id}-${f.name}`, name: f.name, type: f.type ?? "text", autocomplete: f.autocomplete ?? "off", inputmode: f.inputmode ?? null, required: f.required ? "" : null, min: f.min ?? null }))),
    h("button", { type: "submit", class: "btn-primary" }, submitLabel), msg);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (fields.some((f) => f.required && !String(data[f.name] ?? "").trim())) { msg.textContent = L.fRequired; return; }
    if (!to) { msg.textContent = L.fNotReady; return; }
    const body = fields.map((f) => `${f.label}: ${String(data[f.name] ?? "").slice(0, 1000)}`).join("\n");
    location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    msg.textContent = L.fOpened;
  });
  return form;
}

// ---------- Recall alerts (on this device only) ----------
// Saved items are kept in localStorage. Whenever a menu is loaded (page open, refresh, a newer menu.json from the service worker,
// or the demo's simulated change), the saved items' allergen data is compared with the copy stored here. Matching happens on the
// device: nothing about saved items or allergies is sent anywhere. True background push is NOT implemented (docs/decisions/0018).
function recallLine(a) {
  const R = lab(state.lang).recall, it = state.menu?.items.find((i) => i.id === a.itemId);
  if (!it) return null;
  const w = words(a.allergens);
  const optName = a.optionId ? itxt(state.menu.modifierGroups.find((g) => g.id === a.groupId)?.options.find((o) => o.id === a.optionId)?.name) : "";
  const what = a.kind === "contains" ? R.nowContains(w) : a.kind === "may" ? R.nowMay(w) : a.kind === "optionContains" ? R.optionNowContains(optName, w) : R.optionNowMay(optName, w);
  return { itemId: a.itemId, text: R.bannerOne(itxt(it.name), what), item: it, what };
}
function recallBannerItems() {
  const R = lab(state.lang).recall, alerts = recall.pendingAlerts(localStorage).map(recallLine).filter(Boolean);
  if (!alerts.length) return [];
  const text = alerts.length === 1 ? alerts[0].text : R.bannerMany(alerts.length);
  return [h("div", { class: "banner banner-recall", id: "recall-banner", role: "alert" },
    h("p", {}, "⚠ ", text),
    alerts.length > 1 ? h("ul", {}, alerts.slice(0, 4).map((a) => h("li", {}, a.text))) : null,
    h("p", { class: "recall-actions" },
      h("button", { type: "button", class: "link-btn", onclick: (e) => openSheet(alerts[0].item, e.currentTarget) }, R.show), " ",
      h("button", { type: "button", class: "link-btn", id: "recall-dismiss", onclick: () => { recall.clearPending(localStorage); renderBanners(); } }, R.dismiss)))];
}
async function notifyRecall(fresh) {
  if (!fresh.length || !recall.notifyOn(localStorage) || !("Notification" in window) || Notification.permission !== "granted") return;
  const R = lab(state.lang).recall, lines = fresh.map(recallLine).filter(Boolean);
  if (!lines.length) return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    const body = R.notifyBody(lines.length === 1 ? lines[0].text.replace(/ Check before you reorder\.?$/, "") : R.bannerMany(lines.length));
    // Shown by the service worker's registration, so it works from an installed app too.
    if (reg?.showNotification) await reg.showNotification(R.notifyTitle, { body, tag: "recipe-change", icon: "/icons/icon-192.png", data: { url: "/#menu" } });
    else new Notification(R.notifyTitle, { body, tag: "recipe-change" });
  } catch { /* the in-app banner already told the customer */ }
}
function runRecallCheck() {
  if (!state.menu) return;
  let fresh = [];
  try { fresh = recall.checkRecall(localStorage, state.menu); } catch { /* storage blocked: no alerts */ }
  if (fresh.length) { renderBanners(); notifyRecall(fresh); }
}
async function turnOnRecallAlerts() {
  if (!("Notification" in window)) return "none";
  let p = Notification.permission;
  if (p === "default") p = await Notification.requestPermission(); // only ever asked after the customer taps the button
  if (p === "granted") recall.setNotifyOn(localStorage, true);
  return p === "granted" ? "on" : p === "denied" ? "denied" : "default";
}
function recallOptIn(onChange) {
  const R = lab(state.lang).recall, msg = h("p", { class: "fine", role: "status", id: "recall-optin-msg" });
  const supported = "Notification" in window;
  const on = supported && Notification.permission === "granted" && recall.notifyOn(localStorage);
  if (on) msg.textContent = R.optInOn;
  else if (!supported) msg.textContent = R.optInNone;
  else if (Notification.permission === "denied") msg.textContent = R.optInDenied;
  return h("div", { class: "recall-optin", id: "recall-optin" }, h("p", { class: "fine" }, R.optInBody), h("p", { class: "fine" }, R.optInHonest),
    on || !supported ? null : h("button", { type: "button", class: "btn-secondary", id: "recall-optin-btn", onclick: async () => {
      const r = await turnOnRecallAlerts();
      msg.textContent = r === "on" ? R.optInOn : r === "denied" ? R.optInDenied : r === "none" ? R.optInNone : "";
      onChange?.();
    } }, R.optInBtn), msg);
}

// ---------- Live demo sandbox ----------
// The #demo page can "approve" a scripted proposal. That only swaps state.menu for a changed copy kept in this tab's
// sessionStorage; /data/menu.json, the service-worker cache, GitHub and every server are untouched. A banner says so
// on every page, and Reset puts the real menu back.
const SANDBOX_KEY = "mccDemoMenu";
function sandboxMenu() {
  try {
    const m = JSON.parse(sessionStorage.getItem(SANDBOX_KEY) ?? "null");
    if (m && Array.isArray(m.items) && Array.isArray(m.modifierGroups) && Array.isArray(m.categories) && typeof m.menuVersion === "string") return m;
  } catch { /* unreadable: use the real menu */ }
  return null;
}
const sandboxOn = () => state.menu != null && state.menu !== state.baseMenu;
function setSandbox(menu) {
  try { sessionStorage.setItem(SANDBOX_KEY, JSON.stringify(menu)); } catch { /* storage full or blocked: the demo still works in memory */ }
  state.menu = menu;
  render();
  runRecallCheck();
}
function resetSandbox() {
  try { sessionStorage.removeItem(SANDBOX_KEY); } catch { /* nothing to remove */ }
  state.menu = state.baseMenu;
  render();
}
async function renderDemoView() {
  if (!state.menu) return;
  try {
    const m = await import("./demo.js");
    m.renderDemo({ recallOptIn, saveItem: (id) => { if (!recall.savedIds(localStorage).includes(id)) recall.toggleSaved(localStorage, state.menu, id); }, lang: () => state.lang, menu: () => state.menu, baseMenu: () => state.baseMenu, isSandbox: sandboxOn, avoid, setSandbox, reset: resetSandbox, openPicker });
  } catch { clear($("demo-body")).append(h("p", { class: "notice" }, "The demo could not load. Reload the page.")); }
}

// ---------- Home: live Miami weather and the owner's pick for it ----------
// /api/weather is a Netlify Function in front of api.weather.gov. Any failure (offline, NWS down, no pick) leaves
// state.weather empty and the widget is simply not drawn.
async function loadWeather() {
  try {
    if (!navigator.onLine) throw new Error("offline");
    const res = await fetch("/api/weather", { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const w = await res.json();
    state.weather = Number.isFinite(w?.tempF) ? w : null;
  } catch { state.weather = null; }
  if (state.tab === "home") renderHome();
}
function weatherSection() {
  const w = state.weather;
  if (!w || !state.menu) return null;
  const L = ss();
  const pick = weatherPick(state.menu, w, { live: state.live, avoid: avoid() });
  return h("section", { class: "home-section weather", id: "weather", "aria-labelledby": "weather-h" },
    h("h3", { id: "weather-h", class: "section-title" }, L.weatherTitle),
    h("p", { class: "weather-now" }, h("strong", { class: "weather-temp" }, `${w.tempF}°F`), w.shortForecast ? h("span", { lang: "en" }, ` · ${w.shortForecast}`) : null),
    pick ? h("div", { class: "weather-pick" },
      h("p", { class: "fine" }, L.weatherPickLead),
      h("p", { class: "special-name", lang: ilang(pick.item.name) }, itxt(pick.item.name)),
      pick.note ? h("p", { class: "card-desc", lang: pick.note[state.lang] ? null : "en" }, pick.note[state.lang] ?? pick.note.en) : null,
      h("p", { class: "card-price" }, `${priceRange(pick.item, state.lang)} · ${calorieLabel(pick.item, state.lang)}`),
      h("p", { class: "allergens" }, containsLine(pick.item.allergens, state.lang)),
      h("button", { type: "button", class: "btn-secondary", "aria-label": `${L.specialSee}: ${itxt(pick.item.name)}`, onclick: (e) => openSheet(pick.item, e.currentTarget) }, L.specialSee)) : null,
    h("p", { class: "fine" }, L.weatherSource));
}

// ---------- Home ----------
function renderHome() {
  const box = clear($("home-body")), L = ss(), site = state.site ?? {};
  // The owner's pick (today's override from /api/availability, else the weekly pick in menu.json) wins, unless it
  // contains an allergen the customer avoids; then a featured item without it is shown instead.
  const owner = state.menu ? ownerSpecial(state.menu, state.special, state.live) : null;
  const ownerOk = owner && allergyCheck(state.menu, owner.item, avoid()).status !== "contains";
  const special = ownerOk ? owner.item : state.menu ? todaysSpecial(state.menu, { live: state.live, avoid: avoid() }) : null;
  const note = ownerOk && owner.note ? owner.note : null;
  const dirs = site ? mapsLink(site) : null;
  add(box,
    h("section", { class: "hero" },
      placeholderImg("hero", "hero-img"),
      h("div", { class: "hero-copy" },
        h("p", { class: "kicker" }, L.heroKicker),
        h("h3", { class: "hero-title" }, L.heroTitle),
        h("p", { class: "promise" }, L.promise),
        openLabel(),
        h("div", { class: "hero-actions" },
          h("a", { href: "#menu", class: "btn-primary btn-lg" }, L.ctaMenu),
          site.orderUrl ? h("a", { href: site.orderUrl, class: "btn-secondary btn-lg", rel: "noopener" }, L.ctaOrder)
            : h("span", { class: "btn-secondary btn-lg is-disabled" }, L.ctaOrderSoon),
          h("a", { href: dirs ?? "#visit", class: "btn-secondary btn-lg", rel: dirs ? "noopener" : null }, L.ctaDirections)))),
    h("a", { href: "#story", class: "story-strip", id: "story-strip" },
      h("span", { class: "story-strip-names" }, L.storyStrip), h("span", { class: "story-strip-go" }, `${L.storyStripLink} `, h("span", { "aria-hidden": "true" }, "→"))),
    weatherSection(),
    h("section", { class: "home-section", "aria-labelledby": "special-h" },
      h("h3", { id: "special-h", class: "section-title" }, L.specialTitle),
      special ? h("article", { class: "special" },
        special.photo ? photo(special, "special-photo") : placeholderImg("item", "special-img"),
        h("div", { class: "special-body" },
          h("p", { class: "special-name", lang: ilang(special.name) }, itxt(special.name)),
          note ? h("p", { class: "card-desc", lang: note[state.lang] ? null : "en" }, note[state.lang] ?? note.en)
            : h("p", { class: "card-desc", lang: ilang(special.description) }, itxt(special.description)),
          h("p", { class: "card-price" }, `${priceRange(special, state.lang)} · ${calorieLabel(special, state.lang)}`),
          h("p", { class: "allergens" }, containsLine(special.allergens, state.lang)),
          h("button", { type: "button", class: "btn-secondary", "aria-label": `${L.specialSee}: ${itxt(special.name)}`, onclick: (e) => openSheet(special, e.currentTarget) }, L.specialSee)))
        : h("p", {}, L.specialNone)),
    h("section", { class: "home-section promo-allergy", "aria-labelledby": "allergy-h" },
      h("h3", { id: "allergy-h", class: "section-title" }, L.allergyPromoTitle),
      h("p", {}, L.allergyPromo),
      h("button", { type: "button", class: "btn-primary", onclick: openPicker }, state.allergy.on ? L.allergyEdit : L.allergyPromoBtn)),
    h("section", { class: "home-section story-teaser", "aria-labelledby": "story-h" },
      placeholderImg("story", "teaser-img"),
      h("h3", { id: "story-h", class: "section-title" }, L.storyTitle),
      h("p", {}, L.storyTeaser),
      h("a", { href: "#story", class: "btn-secondary" }, L.storyMore)),
    h("section", { class: "home-section", "aria-labelledby": "club-h" },
      h("h3", { id: "club-h", class: "section-title" }, L.clubTitle),
      h("p", {}, L.clubLoyalty),
      h("a", { href: "#club", class: "btn-secondary" }, L.clubTitle)));
}

// ---------- Visit ----------
function renderVisit() {
  const box = clear($("visit-body")), L = ss(), site = state.site ?? {};
  const a = site.address, dirs = mapsLink(site);
  add(box,
    placeholderImg("storefront"),
    openLabel(),
    h("section", { class: "info-block" }, h("h3", {}, L.addressTitle),
      a ? h("address", {}, [a.street, `${a.city}, ${a.region} ${a.postalCode ?? ""}`.trim()].filter(Boolean).map((l) => h("span", { class: "addr-line" }, l)))
        : h("p", { class: "tbd-text" }, L.addressTbd),
      dirs ? h("a", { href: dirs, class: "btn-primary", rel: "noopener" }, L.ctaDirections) : h("p", { class: "fine" }, L.mapTbd)),
    h("section", { class: "info-block" }, h("h3", {}, L.hoursTitle),
      h("table", { class: "hours-table" }, h("tbody", {}, ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => h("tr", {},
        h("th", { scope: "row" }, cap(L.days[d])),
        h("td", {}, (site.hours?.[d] ?? []).map(([f, to]) => `${formatTime(f, state.lang)} – ${formatTime(to, state.lang)}`).join(", ") || L.closed))))),
      h("p", { class: "hours-summary" }, hoursText()),
      h("p", { class: "fine" }, L.holidaysClosed),
      h("p", { class: "fine" }, site.hoursConfirmed ? L.miamiTime : `${L.hoursTbd} · ${L.miamiTime}`)),
    site.phone ? h("section", { class: "info-block" }, h("h3", {}, L.phoneTitle), h("a", { href: `tel:${site.phone.replace(/[^\d+]/g, "")}` }, site.phone)) : null);
}

// ---------- Story ----------
function renderStory() {
  const box = clear($("story-body")), L = ss(), site = state.site ?? {}, story = site.story;
  const founders = (site.cofounders ?? []).map((c) => c.name).filter(Boolean);
  add(box, placeholderImg("story"),
    story ? (story[state.lang] ?? story.en ?? "").split(/\n\n+/).map((p, i) => h("p", { class: `story-p${i === 0 ? " story-lead" : ""}`, lang: story[state.lang] ? null : "en" }, p))
      : h("p", { class: "tbd-text" }, L.storyTbd),
    founders.length ? h("section", { class: "cofounders", "aria-labelledby": "cofounders-h" },
      h("h3", { id: "cofounders-h", class: "section-title" }, L.cofoundersTitle),
      h("ul", { class: "team cofounder-list" }, founders.map((n) => h("li", { class: "cofounder-card" },
        h("span", { class: "avatar", "aria-hidden": "true" }, n.charAt(0)),
        h("span", {}, h("span", { class: "team-name" }, n), h("span", { class: "team-role" }, L.cofounderRole)))))) : null,
    h("div", { class: "home-actions" },
      h("a", { href: "#menu", class: "btn-primary" }, L.ctaMenu),
      h("a", { href: "#visit", class: "btn-secondary" }, L.visitTitle)));
}

// ---------- Catering ----------
function renderCatering() {
  const box = clear($("catering-body")), L = ss();
  add(box,
    placeholderImg("catering"),
    h("p", { class: "kicker" }, L.cateringSub),
    h("p", { class: "lede" }, L.cateringBody),
    mailForm({ id: "catering-form", to: state.site?.cateringEmail, subject: "Colada for the office", submitLabel: L.fSend, fields: [
      { name: "name", label: L.fName, required: true, autocomplete: "name" },
      { name: "email", label: L.fEmail, type: "email", required: true, autocomplete: "email" },
      { name: "phone", label: L.fPhone, type: "tel", autocomplete: "tel" },
      { name: "date", label: L.fDate, type: "date" },
      { name: "people", label: L.fPeople, type: "number", inputmode: "numeric", min: 1 },
      { name: "notes", label: L.fNotes, type: "textarea" },
    ] }));
}

// ---------- Cafecito Club ----------
function renderClub() {
  const box = clear($("club-body")), L = ss();
  add(box,
    placeholderImg("club"),
    h("section", { class: "loyalty card" },
      h("h3", {}, L.clubLoyaltyTitle),
      h("ol", { class: "stamps", "aria-hidden": "true" }, Array.from({ length: 10 }, (_, i) => h("li", { class: i === 9 ? "free" : "" }, i === 9 ? "☕" : ""))),
      h("p", {}, L.clubLoyalty)),
    h("section", { class: "info-block" }, h("h3", {}, L.clubNewsTitle), h("p", {}, L.clubNews),
      mailForm({ id: "club-form", to: state.site?.clubEmail, subject: "Cafecito Club newsletter", submitLabel: L.clubJoin, fields: [
        { name: "name", label: L.fName, autocomplete: "name" },
        { name: "email", label: L.fEmail, type: "email", required: true, autocomplete: "email" },
      ] }),
      h("p", { class: "fine" }, L.clubPrivacy)));
}

// ---------- Allergy card (all three languages, always) ----------
function renderCard() {
  const box = clear($("card-body")), L = ss();
  const A = state.allergy.avoid;
  const majors = A.filter((a) => ALLERGENS.includes(a)), others = A.filter((a) => SENSITIVITIES.includes(a));
  if (!A.length) {
    add(box, h("p", {}, L.cardNone), h("button", { type: "button", class: "btn-primary", onclick: openPicker }, L.cardChoose));
    return;
  }
  add(box,
    h("p", { class: "fine" }, L.cardIntro),
    h("div", { class: "allergy-cards" }, ["en", "es", "ht"].map((lg) => h("article", { class: "allergy-card", lang: lg, "aria-labelledby": `ac-${lg}` },
      h("p", { class: "allergy-card-lang" }, { en: "English", es: "Español", ht: "Kreyòl" }[lg]),
      h("h3", { id: `ac-${lg}` }, majors.length ? st(lg).cardHead : st(lg).cardHeadSens),
      h("p", { class: "allergy-card-list" }, A.map((a) => t(lg).allergens[a]).join(" · ")),
      majors.length ? h("p", {}, st(lg).cardBody(words(majors, lg))) : null,
      others.length ? h("p", {}, st(lg).cardBodyOther(words(others, lg))) : null))),
    h("button", { type: "button", class: "btn-secondary", onclick: openPicker }, L.allergyEdit));
}

// ---------- Ask (concierge) ----------
function renderAsk() {
  const box = clear($("ask-body")), L = ss();
  const log = h("div", { class: "ask-log", id: "ask-log", role: "log", "aria-live": "polite", "aria-label": L.askTitle });
  const bubble = (m) => h("div", { class: `ask-bubble ${m.from}` },
    h("p", { class: "ask-who" }, m.from === "you" ? L.askYou : L.askUs),
    h("p", { class: "ask-text" }, m.text),
    m.showCard ? h("a", { href: "#allergy-card", class: "btn-primary" }, L.askShowCard) : null);
  for (const m of state.chat) log.append(bubble(m));
  const input = h("input", { id: "ask-q", name: "q", type: "text", autocomplete: "off", maxlength: 300, placeholder: L.askPlaceholder, enterkeyhint: "send" });
  const ask = (q) => {
    if (!q.trim() || !state.menu) return;
    const r = conciergeAnswer(state.menu, q, { lang: state.lang, avoid: avoid(), live: state.live, site: { hoursText: hoursText() } });
    state.chat.push({ from: "you", text: q }, { from: "us", text: r.text, showCard: r.showCard, kind: r.kind });
    state.chat = state.chat.slice(-20);
    renderAsk();
    $("ask-q")?.focus();
  };
  add(box,
    h("p", { class: "lede" }, L.askIntro),
    log,
    h("form", { class: "ask-form", onsubmit: (e) => { e.preventDefault(); ask(input.value); } },
      h("label", { for: "ask-q", class: "visually-hidden" }, L.askLabel), input,
      h("button", { type: "submit", class: "btn-primary" }, L.askSend)),
    state.chat.length ? null : h("div", { class: "ask-examples" }, h("p", { class: "fine" }, L.askTry),
      L.askExamples.map((q) => h("button", { type: "button", class: "chip", onclick: () => ask(q) }, q))),
    h("p", { class: "fine" }, L.askNote));
  log.scrollTop = log.scrollHeight;
}

// ---------- For café owners: MenuGuard AI ----------
function renderOwners() {
  const lg = ownersLang(state.lang), L = st(lg).owners, box = clear($("owners-body"));
  $("view-owners").lang = lg !== state.lang ? lg : "";
  if (!$("view-owners").lang) $("view-owners").removeAttribute("lang");
  const money = (n) => formatPrice(n, lg).replace(/\.00$/, "");
  const sources = [
    ["FARE, Food Allergy Facts and Statistics", "https://www.foodallergy.org/resources/facts-and-statistics"],
    ["Furlong TJ, DeSimone J, Sicherer SH. Peanut and tree nut allergic reactions in restaurants and other food establishments. J Allergy Clin Immunol. 2001;108(5):867-870", "https://pubmed.ncbi.nlm.nih.gov/11692117/"],
    ["CDC EHS-Net: Food Allergy Knowledge and Attitudes of Restaurant Managers and Staff", "https://stacks.cdc.gov/view/cdc/44343"],
  ];
  const itemsInput = h("input", { id: "calc-items", type: "number", min: 1, max: 500, inputmode: "numeric", value: state.menu?.items.length ?? 30 });
  const lowInput = h("input", { id: "calc-low", type: "number", min: 0, inputmode: "decimal", value: 25 });
  const highInput = h("input", { id: "calc-high", type: "number", min: 0, inputmode: "decimal", value: 100 });
  const out1 = h("p", { class: "calc-out" }), out2 = h("p", { class: "calc-out calc-plan" });
  const recalc = () => {
    const r = savings({ items: itemsInput.value, perItemLow: lowInput.value, perItemHigh: highInput.value, monthly: 49 });
    out1.textContent = L.calcOneTime(r.items, money(r.oneTimeLow), money(r.oneTimeHigh));
    out2.textContent = L.calcPlan(money(r.monthly), money(r.yearly));
  };
  for (const i of [itemsInput, lowInput, highInput]) i.addEventListener("input", recalc);
  recalc();
  const plans = state.site?.menuguard?.plans ?? [];
  const team = state.team; // the live Agent Console agents only (team.json is built from console: true agents)
  add(box,
    h("section", { class: "mg-hero" },
      h("p", { class: "mg-badge" }, h("span", { class: "mg-shield", "aria-hidden": "true" }, "◆"), L.kicker),
      h("h3", { class: "hero-title" }, L.headline),
      h("p", { class: "lede" }, L.lede),
      h("div", { class: "hero-actions" },
        h("a", { href: "#demo", class: "btn-primary btn-lg" }, ss().demoLink),
        h("a", { href: "#health", class: "btn-secondary btn-lg" }, xs(state.lang).healthLink),
        h("a", { href: "#book-demo", class: "btn-secondary btn-lg" }, L.demoTitle))),
    h("section", { class: "mg-section", "aria-labelledby": "mg-problem" },
      h("h3", { id: "mg-problem", class: "section-title" }, L.problemTitle),
      h("div", { class: "stats" },
        h("figure", { class: "stat" }, h("p", { class: "stat-num" }, "33M+"), h("figcaption", {}, h("p", {}, L.stat1), h("p", { class: "fine" }, h("a", { href: sources[0][1], rel: "noopener" }, L.src1)))),
        h("figure", { class: "stat" }, h("p", { class: "stat-num" }, "45%"), h("figcaption", {}, h("p", {}, L.stat2), h("p", { class: "fine" }, h("a", { href: sources[1][1], rel: "noopener" }, L.src2)))),
        h("figure", { class: "stat" }, h("p", { class: "stat-num" }, "$ / item"), h("figcaption", {}, h("p", {}, L.stat3), h("p", { class: "fine" }, L.src3))))),
    h("section", { class: "mg-section", "aria-labelledby": "mg-how" },
      h("h3", { id: "mg-how", class: "section-title" }, L.howTitle),
      h("ol", { class: "steps" }, L.steps.map(([title, body], i) => h("li", { class: "step" }, h("span", { class: "step-n", "aria-hidden": "true" }, String(i + 1)), h("p", { class: "step-title" }, title), h("p", {}, body))))),
    h("section", { class: "mg-section", "aria-labelledby": "mg-calc" },
      h("h3", { id: "mg-calc", class: "section-title" }, L.calcTitle),
      h("div", { class: "card calc" },
        h("div", { class: "field" }, h("label", { for: "calc-items" }, L.calcItems), itemsInput),
        h("div", { class: "field-row" },
          h("div", { class: "field" }, h("label", { for: "calc-low" }, L.calcLow), lowInput),
          h("div", { class: "field" }, h("label", { for: "calc-high" }, L.calcHigh), highInput)),
        h("p", { class: "fine" }, L.calcNote),
        h("div", { class: "calc-results", role: "status", "aria-live": "polite" }, out1, out2),
        h("p", { class: "fine" }, L.calcFine))),
    h("section", { class: "mg-section", "aria-labelledby": "mg-team" },
      h("h3", { id: "mg-team", class: "section-title" }, L.teamTitle),
      h("p", {}, L.teamNote),
      h("ul", { class: "team" }, team.map((a) => h("li", { class: "team-member" },
        h("span", { class: "avatar", "aria-hidden": "true" }, a.displayName.charAt(0)),
        h("span", {}, h("span", { class: "team-name" }, a.displayName), h("span", { class: "team-role", lang: lg === "en" ? null : "en" }, a.role)))))),
    h("section", { class: "mg-section", "aria-labelledby": "mg-pricing" },
      h("h3", { id: "mg-pricing", class: "section-title" }, L.pricingTitle),
      h("div", { class: "plans" }, plans.map((p) => h("article", { class: `plan${p.id === "cafe-pro" ? " plan-featured" : ""}`, "aria-labelledby": `plan-${p.id}` },
        h("h4", { id: `plan-${p.id}` }, p.name),
        h("p", { class: "plan-price" }, p.priceMonthly != null ? [money(p.priceMonthly), h("span", { class: "per" }, L.perMonth)] : L.custom),
        h("p", {}, L.plans[p.id] ?? "")))),
      h("p", { class: "fine" }, L.plansNote)),
    h("section", { class: "mg-section", id: "book-demo", "aria-labelledby": "mg-demo", tabindex: "-1" },
      h("h3", { id: "mg-demo", class: "section-title" }, L.demoTitle),
      mailForm({ id: "demo-form", to: state.site?.menuguard?.salesEmail, subject: "MenuGuard AI demo request", submitLabel: L.fBook, fields: [
        { name: "name", label: st(lg).fName, required: true, autocomplete: "name" },
        { name: "cafe", label: L.fCafe, required: true, autocomplete: "organization" },
        { name: "email", label: st(lg).fEmail, type: "email", required: true, autocomplete: "email" },
        { name: "items", label: L.fItems, type: "number", inputmode: "numeric", min: 1 },
        { name: "message", label: L.fMessage, type: "textarea" },
      ] }),
      h("p", { class: "fine" }, L.honesty)),
    h("section", { class: "mg-section", "aria-labelledby": "mg-sources" },
      h("h3", { id: "mg-sources", class: "section-title" }, L.sourcesTitle),
      h("ol", { class: "sources" }, sources.map(([label, url]) => h("li", {}, h("a", { href: url, rel: "noopener" }, label))))));
}

// ---------- More ----------
function renderMore() {
  const box = clear($("more-body")), L = ss();
  const link = (href, label, sub) => h("li", {}, h("a", { href, class: "more-link" }, h("span", {}, label), sub ? h("span", { class: "fine" }, sub) : null, h("span", { class: "chev", "aria-hidden": "true" }, "›")));
  add(box, h("ul", { class: "more-list" },
    link("#search", L.moreSearch), link("#story", L.storyPageTitle), link("#catering", L.cateringTitle, L.cateringSub),
    link("#club", L.clubTitle), link("#allergy-card", L.cardTitle), link("#info", L.moreInfo),
    link("#owners", L.moreOwners, L.poweredBy), link("#demo", L.demoLink),
    link("#class", xs(state.lang).navClass), link("#ticket", xs(state.lang).navTicket), link("#staff", xs(state.lang).navStaff), link("#health", xs(state.lang).navHealth), link("#tent", xs(state.lang).navTent), link("#tools", xs(state.lang).navTools), link("/console/", L.staffSignIn)));
}

// ---------- Footer ----------
// Address, phone and hours on every page (the school-project stand-ins in data/site.json until the real shop's are set).
function footerContact() {
  const site = state.site ?? {}, a = site.address, dirs = mapsLink(site);
  if (!a && !site.phone) return null;
  return h("div", { class: "footer-contact" },
    a ? h("address", {}, h("span", { class: "addr-line" }, a.street), h("span", { class: "addr-line" }, `${a.city}, ${a.region} ${a.postalCode ?? ""}`.trim())) : null,
    site.phone ? h("p", {}, h("a", { href: `tel:${site.phone.replace(/[^\d+]/g, "")}` }, site.phone)) : null,
    hoursText(true) ? h("p", { class: "fine" }, hoursText(true)) : null,
    dirs ? h("a", { href: dirs, rel: "noopener" }, ss().ctaDirections) : null);
}

function renderFooter() {
  const box = clear($("site-footer")), L = ss();
  add(box,
    h("p", { class: "footer-brand" }, s().appName),
    h("p", { class: "fine" }, L.footerTag),
    footerContact(),
    h("nav", { "aria-label": L.nav.more },
      h("ul", { class: "footer-links" }, [["#visit", L.visitTitle], ["#story", L.storyPageTitle], ["#catering", L.cateringTitle], ["#club", L.clubTitle], ["#owners", L.moreOwners], ["#demo", L.demoLink], ["/console/", L.staffSignIn]]
        .map(([href, label]) => h("li", {}, h("a", { href }, label))))),
    h("a", { href: "#owners", class: "mg-pill" }, h("span", { class: "mg-shield", "aria-hidden": "true" }, "◆"), L.poweredBy));
}

// ---------- info ----------
function renderInfo() {
  const box = clear($("info-body"));
  const installBtn = state.installEvent ? h("button", { type: "button", class: "btn-primary", onclick: install }, s().installBtn) : null;
  add(box,
    h("section", { class: "info-block" }, h("h3", {}, s().pricesTitle), h("p", {}, s().taxLine)),
    h("section", { class: "info-block" }, h("h3", {}, s().nutritionTitle), h("p", {}, s().fda1), h("p", {}, s().fda2), h("p", {}, s().estExplain)),
    h("section", { class: "info-block" }, h("h3", {}, s().allergensTitle), h("p", {}, s().allergenNotice), h("p", {}, s().dietNote)),
    h("section", { class: "info-block" }, h("h3", {}, lab(state.lang).recall.optInTitle), recallOptIn(), h("p", { class: "fine" }, lab(state.lang).recall.privacy)),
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
  if (sandboxOn()) box.append(h("p", { class: "banner banner-demo", id: "demo-banner" }, `◆ ${ss().demoBanner} `, h("button", { type: "button", class: "link-btn", onclick: resetSandbox }, ss().demoReset)));
  for (const a of recallBannerItems()) box.append(a);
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
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { reg.update().catch(() => {}); refreshMenu(); } });
  } catch {
    // No service worker (private mode, old browser): the app still works from the network.
  }
}

// ---------- tabs ----------
function showTab(view, { focus = true } = {}) {
  state.tab = view;
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== view;
  const tab = TAB_OF[view] ?? "more";
  for (const a of document.querySelectorAll(".tab")) {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  if (view === "search") renderResults();
  if (view === "demo") renderDemoView();
  if (view !== "extra") import("./extras.js").then((m) => m.stopExtras()).catch(() => {});
  if (view === "tools") renderToolsView();
  if (focus) $(`view-${view}`).querySelector("h2")?.focus?.();
  if (focus && view !== "menu") window.scrollTo(0, 0);
}

const EXTRA = ["class", "present", "ticket", "staff", "health", "tent"];
async function renderExtraView(name, arg) {
  try {
    const m = await import("./extras.js");
    await m.renderExtra(name, { lang: state.lang, menu: () => state.menu, site: state.site, origin: location.origin, saved: () => state.allergy.avoid, openPicker }, arg);
  } catch { clear($("extra-body")).append(h("p", { class: "notice" }, "This page could not load. Reload and try again.")); }
}
async function renderToolsView() {
  if (!state.menu) return;
  try {
    const m = await import("./owner-tools.js");
    await m.mountOwnerTools($("tools-body"), { mode: "demo", menu: () => state.menu, baseMenu: () => state.baseMenu, setSandbox, reset: resetSandbox });
  } catch { clear($("tools-body")).append(h("p", { class: "notice" }, "The owner tools demo could not load. Reload the page.")); }
}
function route() {
  const hash = location.hash.slice(1);
  const [head, arg] = hash.split("/");
  if (head === "allergy") { showTab("home", { focus: false }); history.replaceState(null, "", "#home"); openPicker(); return; }
  if (EXTRA.includes(head)) { showTab("extra", { focus: false }); renderExtraView(head, arg); return; }
  // Home is the first page people see; #menu, #drinks and #food (app shortcuts) open the menu.
  if (hash === "" || hash === "home") return showTab("home", { focus: hash === "home" });
  if (VIEWS.includes(hash) && hash !== "menu") return showTab(hash);
  if (hash === "book-demo") { showTab("owners", { focus: false }); $("book-demo")?.scrollIntoView(); $("book-demo")?.focus({ preventScroll: true }); return; }
  showTab("menu", { focus: false });
  if (!state.menu) return;
  if (hash === "drinks") scrollToCategory(categories().find((c) => c.kind === "drinks")?.id);
  else if (hash === "food") scrollToCategory(categories().find((c) => c.kind === "food")?.id ?? "food");
}

// ---------- start ----------
$("lang-select").addEventListener("change", (e) => {
  state.lang = LANGS.includes(e.target.value) ? e.target.value : "en";
  localStorage.setItem("lang", state.lang);
  render();
  if (state.tab === "extra") route();
});
$("allergy-switch").addEventListener("click", () => {
  if (state.allergy.on) { state.allergy = { ...state.allergy, on: false }; saveAllergy(); render(); }
  else if (state.allergy.avoid.length) { state.allergy = { ...state.allergy, on: true }; saveAllergy(); render(); }
  else openPicker();
});
$("q").addEventListener("input", (e) => { state.query = e.target.value; renderResults(); });
$("search-form").addEventListener("submit", (e) => { e.preventDefault(); $("q").blur(); });
for (const id of ["item-sheet", "allergy-picker"]) {
  $(id).addEventListener("close", () => state.lastFocus?.focus?.());
  $(id).addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
}
for (const v of VIEWS) $(`view-${v}`).querySelector("h2")?.setAttribute("tabindex", "-1");
window.addEventListener("hashchange", route);
window.addEventListener("online", () => { renderBanners(); loadAvailability(); });
window.addEventListener("offline", renderBanners);
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.installEvent = e; if (state.menu) renderInfo(); });
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  for (const el of document.querySelectorAll(".open-label")) el.replaceWith(openLabel() ?? "");
  if (navigator.onLine) loadAvailability();
}, 60_000);

render();
await loadData();
route();
loadWeather(); // not awaited: the page never waits for the weather
registerServiceWorker();
