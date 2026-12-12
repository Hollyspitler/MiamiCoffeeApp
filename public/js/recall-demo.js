// Demo for recall alerts (#demo): save a sample item, change its recipe in the DEMO menu, and watch the same alert the real app shows
// (banner, plus a phone notification if the customer allowed it). Nothing is sent anywhere; Reset puts the real menu back.
import { h, add } from "./dom.js";
import { t, itemText, ALLERGENS, itemHas } from "./menu-core.js";
import { lab } from "./lab-strings.js";

const SAMPLE = "chocolate-chip-cookie";
export function renderRecallDemo(host) {
  const lang = host.lang(), L = lab(lang).recall, tl = t(lang);
  const msg = h("p", { class: "fine", role: "status", id: "recall-demo-msg" });
  const btn = h("button", { type: "button", class: "btn-primary", id: "recall-simulate", onclick: async () => {
    const E = await import("./owner-engine.js");
    const menu = host.menu(), it = menu.items.find((i) => i.id === SAMPLE);
    if (!it) return;
    host.saveItem(SAMPLE); // saved on this device first, so the change is compared with what it said a moment ago
    const next = ["sesame", "tree-nuts", "peanuts"].find((a) => !itemHas(it).includes(a) && !(it.mayContain ?? []).includes(a)) ?? "sesame";
    const r = await E.applyOperations(menu, [{ op: "update_item", itemId: SAMPLE, changes: { allergens: ALLERGENS.filter((a) => [...it.allergens, next].includes(a)), allergensReviewed: null } }]);
    if (r.error || !E.validateMenu(r.menu).valid) { msg.textContent = String(r.error ?? "The validator refused the demo change."); return; }
    host.setSandbox(r.menu);
    msg.textContent = `${L.simulated} (${itemText(it.name, lang)}: ${tl.allergens[next]})`;
  } }, L.simulate);
  return h("section", { class: "card form-card demo-card", id: "demo-recall", "aria-labelledby": "recall-h", lang },
    h("h3", { id: "recall-h", class: "section-title" }, L.optInTitle), host.recallOptIn(), h("p", { class: "fine" }, L.simulateNote), h("div", { class: "form-actions" }, btn), msg, h("p", { class: "fine" }, L.privacy));
}
