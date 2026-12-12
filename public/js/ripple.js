// Allergen Ripple (on #demo): pick a supplier change, see every item and option it reaches light up, read the draft proposal,
// Approve it in the DEMO menu only. Client-only: no fetch, no keys, no cost. The computation is rippleImpact() in owner-core.mjs
// (the same pure logic the label-reading Function uses), loaded as owner-engine.js. Approve changes this tab's sandbox menu only.
import { h, add, clear } from "./dom.js";
import { t, ALLERGENS, itemText, allergyCheck } from "./menu-core.js";
import { lab } from "./lab-strings.js";

// Presets name an ingredient in data/menu.json (menu.ingredients) and what the new label says.
export const PRESETS = [
  { id: "caramel", ingredientId: "caramel-sauce", allergen: "tree-nuts", kind: "may" },
  { id: "oat", ingredientId: "oat-milk", allergen: "tree-nuts", kind: "may" },
  { id: "cookie", ingredientId: "cookie-dough", allergen: "sesame", kind: "contains" },
  { id: "vanilla", ingredientId: "vanilla-syrup", allergen: "milk", kind: "contains" },
];

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let engine;
const loadEngine = () => (engine ??= import("./owner-engine.js"));

// State survives re-renders (language switch, Approve rebuilding the page).
let rs = { sel: PRESETS[0].id, custom: { target: "", allergen: "tree-nuts", kind: "may" }, result: null, before: null, phase: "idle", lit: 0 };
export const resetRipple = () => { rs = { ...rs, result: null, before: null, phase: "idle", lit: 0 }; };

// How many items a customer avoiding one allergen sees in each state (hidden / ask staff / swap / shown).
export function effectCounts(menu, allergen) {
  const c = { contains: 0, ask: 0, swap: 0, ok: 0 };
  for (const it of menu.items) if (it.availability?.status !== "hidden") c[allergyCheck(menu, it, [allergen]).status]++;
  return c;
}

export function renderRipple(host) {
  const lang = host.lang(), L = lab(lang).ripple, tl = t(lang);
  const menu = host.menu();
  if (rs.phase === "approved" && !host.isSandbox?.()) rs.phase = "shown"; // the banner's Reset put the real menu back
  const root = h("section", { class: "card form-card demo-card ripple", id: "demo-ripple", "aria-labelledby": "ripple-h", lang });
  const out = h("div", { class: "ripple-out", "aria-live": "polite" });
  const word = (a) => tl.allergens[a] ?? a;
  const gname = (id) => { const g = (rs.before ?? menu).modifierGroups.find((x) => x.id === id); return g ? itemText(g.name, lang) : id; };
  const tagWord = (d) => L.tagWords[d] ?? d;

  const draw = async (animate) => {
    clear(out);
    const r = rs.result;
    if (!r) return;
    const c = r.counts;
    const summary = h("p", { class: "ripple-summary", id: "ripple-summary", role: "status" }, "");
    const grid = h("ul", { class: "ripple-grid", "aria-label": L.itemsTitle });
    add(out, summary);
    if (!c.items && !c.options) { summary.textContent = L.noneFound; return; }
    const line = (ch) => ch.already ? L.already(word(ch.allergen)) : ch.kind === "contains" ? L.changeContains(word(ch.allergen)) : L.changeMay(word(ch.allergen));
    const cards = r.items.map((it) => {
      const lines = it.changes.map((ch) => h("span", { class: `ripple-change${ch.already ? " is-already" : ""}` }, line(ch)));
      return h("li", { class: `ripple-item${it.needsChange ? "" : " is-same"}`, "data-item": it.itemId, "data-where": it.where },
        h("span", { class: "ripple-name" }, itemText(it.name, lang)),
        h("span", { class: `ripple-where where-${it.where}` }, it.where === "recipe" ? L.whereRecipe : L.whereOption),
        lines,
        it.droppedDiet?.length ? h("span", { class: "ripple-change" }, L.dropped(it.droppedDiet.map(tagWord).join(", "))) : null,
        it.offers?.length ? h("span", { class: "ripple-offers" }, (it.offers.some((o) => o.isDefault) ? L.offersDefault : L.offers)(it.offers.map((o) => itemText(o.name, lang)).filter((x, i, a) => a.indexOf(x) === i).join(", "))) : null);
    });
    if (r.options.length) {
      add(out, h("h4", {}, L.optionsTitle), h("ul", { class: "ripple-options" }, r.options.map((o) => h("li", { class: `ripple-opt${o.needsChange ? " is-lit" : ""}`, "data-option": o.optionId },
        h("strong", {}, itemText(o.name, lang)), " ", h("span", { class: "fine" }, `(${gname(o.groupId)})`), " ", o.changes.map((ch) => h("span", { class: "ripple-change" }, line(ch)))))));
    }
    add(out, h("h4", {}, L.itemsTitle), grid);
    // Light the cards up one by one (all at once when motion is reduced or the page is just re-drawn).
    const quick = !animate || reduced();
    for (const el of cards) grid.append(el);
    if (quick) { for (const el of cards) el.classList.add("is-lit"); rs.lit = cards.length; summary.textContent = L.summary(c.items, c.options, c.itemsChanged); }
    else {
      summary.textContent = L.working;
      const step = Math.max(45, Math.min(140, 1800 / cards.length));
      for (let i = 0; i < cards.length; i++) {
        if (!grid.isConnected) return;
        cards[i].classList.add("is-lit"); rs.lit = i + 1;
        await sleep(step);
      }
      summary.textContent = L.summary(c.items, c.options, c.itemsChanged);
    }

    // Draft proposal
    const E = await loadEngine();
    const m = rs.before ?? menu;
    const opLine = (o) => {
      if (o.op === "update_modifier_option") {
        const opt = m.modifierGroups.find((g) => g.id === o.groupId)?.options.find((x) => x.id === o.optionId);
        const bits = [];
        if (o.changes.allergens) bits.push(`${tl.contains}: ${o.changes.allergens.map(word).join(", ")}`);
        if (o.changes.mayContain) bits.push(`${tl.mayContain}: ${o.changes.mayContain.map(word).join(", ")}`);
        return L.opOption(`${itemText(opt?.name, lang)} (${gname(o.groupId)})`, bits.join("; "));
      }
      const it = m.items.find((x) => x.id === o.itemId);
      const bits = [];
      if (o.changes.allergens) bits.push(`${tl.contains}: ${o.changes.allergens.map(word).join(", ")}`);
      if (o.changes.mayContain) bits.push(`${tl.mayContain}: ${o.changes.mayContain.map(word).join(", ")}`);
      bits.push(L.opReview);
      return L.opItem(itemText(it?.name, lang), bits.join("; "));
    };
    const approved = rs.phase === "approved";
    const approve = h("button", { type: "button", class: "btn-primary", id: "ripple-approve", disabled: approved || !r.operations.length, onclick: async (e) => {
      const applied = await E.applyOperations(rs.before ?? menu, r.operations);
      if (applied.error || !E.validateMenu(applied.menu).valid) { e.target.after(h("p", { class: "notice", role: "alert" }, String(applied.error ?? "The validator refused this change."))); return; }
      rs.phase = "approved";
      host.setSandbox(applied.menu);
    } }, L.approve);
    const box = h("div", { class: "ripple-proposal", id: "ripple-proposal" },
      h("h4", {}, L.proposalTitle),
      r.operations.length ? h("p", { class: "fine" }, L.proposalIntro(r.operations.length)) : h("p", { class: "fine" }, L.nothingToDo),
      r.operations.length ? h("ul", { class: "demo-diff", id: "ripple-ops" }, r.operations.map((o) => h("li", {}, opLine(o)))) : null,
      h("details", { class: "demo-ops" }, h("summary", {}, "JSON"), h("pre", { tabindex: "0" }, JSON.stringify(r.operations, null, 2))),
      h("div", { class: "form-actions" }, approve));
    add(out, box);
    if (approved) {
      const before = effectCounts(rs.before ?? menu, r.additions[0]?.allergen), after = effectCounts(menu, r.additions[0]?.allergen);
      const row = (label, k) => h("li", {}, L.effectRow(label, before[k], after[k]));
      add(out, h("div", { class: "demo-approved", id: "ripple-approved", role: "status", tabindex: "-1" },
        h("p", {}, h("strong", {}, `✓ ${L.approved}`)),
        h("h4", {}, L.effectTitle(word(r.additions[0]?.allergen))),
        h("ul", { class: "ripple-effect", id: "ripple-effect" }, row(L.effectHidden, "contains"), row(L.effectAsk, "ask"), row(L.effectSwap, "swap"), row(L.effectOk, "ok")),
        h("p", { class: "fine" }, L.confirmStaff),
        h("div", { class: "form-actions" },
          h("a", { href: "#menu", class: "btn-primary", id: "ripple-see-menu" }, L.seeMenu),
          h("button", { type: "button", class: "btn-secondary", id: "ripple-allergy", onclick: () => host.openPicker() }, L.seeAllergy),
          h("button", { type: "button", class: "btn-secondary", id: "ripple-reset", onclick: () => { host.reset(); resetRipple(); } }, L.reset))));
    }
  };

  const run = async () => {
    const E = await loadEngine();
    const preset = PRESETS.find((p) => p.id === rs.sel);
    const base = rs.phase === "approved" ? (rs.before ?? menu) : menu;
    let target, additions;
    if (preset) { target = { ingredientId: preset.ingredientId }; additions = [{ allergen: preset.allergen, kind: preset.kind }]; }
    else {
      const [kind, id] = rs.custom.target.split(":");
      target = kind === "ingredient" ? { ingredientId: id } : { optionId: id };
      additions = [{ allergen: rs.custom.allergen, kind: rs.custom.kind }];
    }
    rs.before = base; rs.phase = "shown";
    rs.result = E.rippleImpact(base, target, additions);
    await draw(true);
    document.getElementById("ripple-summary")?.scrollIntoView?.({ block: "nearest" });
  };

  const presetBtns = PRESETS.map((p) => h("button", { type: "button", class: `chip${rs.sel === p.id ? " is-on" : ""}`, "aria-pressed": rs.sel === p.id ? "true" : "false", "data-preset": p.id,
    onclick: () => { rs.sel = p.id; rs.result = null; rs.phase = "idle"; for (const b of presetBtns) { const on = b.dataset.preset === p.id; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); } clear(out); } }, L.presets[p.id]));

  const targetSel = h("select", { id: "ripple-target" });
  const allergenSel = h("select", { id: "ripple-allergen" }, ALLERGENS.map((a) => h("option", { value: a }, tl.allergens[a])));
  const kindSel = h("select", { id: "ripple-kind" }, h("option", { value: "contains" }, L.contains), h("option", { value: "may" }, L.may));
  import("./owner-engine.js").then((E) => {
    for (const ch of E.rippleChoices(menu)) targetSel.append(h("option", { value: `${ch.kind}:${ch.id}` }, itemText(ch.name, lang)));
    targetSel.value = rs.custom.target || targetSel.options[0]?.value || "";
    rs.custom.target = targetSel.value;
  }).catch(() => {});
  allergenSel.value = rs.custom.allergen; kindSel.value = rs.custom.kind;
  targetSel.addEventListener("change", () => { rs.custom.target = targetSel.value; });
  allergenSel.addEventListener("change", () => { rs.custom.allergen = allergenSel.value; });
  kindSel.addEventListener("change", () => { rs.custom.kind = kindSel.value; });

  add(root, h("h3", { id: "ripple-h", class: "section-title" }, L.title), h("p", {}, L.intro),
    h("p", { class: "fine" }, L.pickPreset), h("div", { class: "chips", id: "ripple-presets" }, presetBtns),
    h("details", { class: "ripple-custom" }, h("summary", {}, L.orCustom),
      h("label", { for: "ripple-target" }, L.ingredient), targetSel, h("label", { for: "ripple-allergen" }, L.allergen), allergenSel, h("label", { for: "ripple-kind" }, L.kindLabel), kindSel),
    h("div", { class: "form-actions" }, h("button", { type: "button", class: "btn-primary", id: "ripple-run", onclick: () => { const customOpen = root.querySelector(".ripple-custom").open; if (customOpen) rs.sel = ""; run(); } }, L.show)),
    out);
  if (rs.result) { draw(false); }
  return root;
}
