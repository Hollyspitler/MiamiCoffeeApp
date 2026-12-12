// Owner tools: This week, Supplier labels, Photo import, Square sync, Audit report, Insights.
// Two modes with the same screens:
//   "demo"  (customer site #tools, class demo): runs the real pure logic in the browser (owner-engine.js = netlify/functions/_lib/owner-core.mjs
//           + the menu validator + the operations code). Nothing is sent anywhere; "Approve (demo)" changes only this tab's sandbox menu.
//   "live"  (Agent Console, super_admin): the same screens call /api/owner/*, /api/square/sync and /api/insights. Those Functions only ever
//           make a normal proposal, which still needs Approve in the Proposals tab. Nothing writes the menu or Square directly.
import { h, add, clear } from "./dom.js";

const today = () => new Date().toISOString().slice(0, 10);
const DEMO_LABEL = "Ingredients: oats, water, sunflower oil, soy lecithin, salt.\nContains: soy.\nMay contain tree nuts.";
const DEMO_SOLD = { "2026-12-07": { "mamey-batido": 2, flan: 1 }, "2026-12-08": { "mamey-batido": 3, "guava-pastelito": 2 }, "2026-12-09": { "mamey-batido": 2, flan: 2 } };
const DEMO_ROWS = "Cortadito | 3.75\nCafe con leche | 4.75\nGuava pastelito | 2.75\nOat milk latte | 5.75\nEmpanada | 3.50\nFlan | 4.50";

function opText(menu, o) {
  const name = (id) => menu.items.find((i) => i.id === id)?.name.en ?? id;
  if (o.op === "set_price") return `Price: ${name(o.itemId)}${o.sizeId ? ` (${o.sizeId})` : ""} to $${o.price}`;
  if (o.op === "add_item") return `New draft item (hidden, unconfirmed): ${o.item.name.en}, $${o.item.sizes?.[0]?.price}`;
  if (o.op === "update_modifier_option") return `Option ${o.optionId} in ${o.groupId}: ${Object.keys(o.changes ?? {}).join(", ")}`;
  if (o.op === "update_item") { const ks = Object.keys(o.changes ?? {}); return `${name(o.itemId)}: ${ks.includes("allergensReviewed") && o.changes.allergensReviewed ? "owner reviewed allergens" : `update ${ks.join(", ")}`}`; }
  return o.op;
}

export async function mountOwnerTools(root, ctx) {
  const live = ctx.mode === "live";
  const E = live ? null : await import("./owner-engine.js");
  const box = clear(root);
  const session = { rechecks: [], optIn: false };
  const menu = () => ctx.menu();

  // A proposal: what changes, and how it gets approved.
  async function showProposal(into, { summary, ops = [], lines = null, proposal = null }) {
    const m = live ? null : menu();
    const list = lines ?? ops.map((o) => opText(m, o));
    const card = h("article", { class: "proposal", "aria-label": "Proposal" }, h("h4", {}, summary),
      list.length ? h("ul", { class: "item-diff" }, list.map((t) => h("li", {}, t))) : h("p", { class: "fine" }, "Nothing to change."));
    if (live) card.append(proposal ? h("p", { class: "status", role: "status" }, "Proposal made. Open the Proposals tab to review it and click Approve. Nothing was changed yet.") : null);
    else if (ops.length) {
      card.append(h("p", { class: "fine" }, "Demo: nothing real changes. The owner still has to approve every change."),
        h("button", { type: "button", class: "btn-primary", onclick: async (e) => {
          const r = await E.applyOperations(menu(), ops);
          const ok = !r.error && E.validateMenu(r.menu).valid;
          if (!ok) { card.append(h("p", { class: "notice", role: "alert" }, `The validator refused this: ${r.error ?? "invalid menu"}`)); return; }
          e.currentTarget.disabled = true; ctx.setSandbox(r.menu);
          card.append(h("p", { class: "status", role: "status" }, "Approved in the demo sandbox. Open the menu to see it, or Reset the demo below."));
        } }, "Approve (demo only)"));
    }
    clear(into).append(card);
  }
  const section = (id, title, intro, ...body) => { const s = h("section", { class: "panel tool", id: `tool-${id}`, "aria-labelledby": `tool-${id}-h` }, h("h3", { id: `tool-${id}-h` }, title), h("p", { class: "fine" }, intro), ...body); box.append(s); return s; };
  const field = (label, el) => h("label", { class: "stack" }, label, el);
  const fail = (into, e) => clear(into).append(h("p", { class: "notice", role: "alert" }, String(e?.message ?? e)));
  const call = async (path, method = "GET", body) => { const r = await ctx.api(path, { method, body }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? `Request failed (${r.status})`); return j; };

  add(box, h("p", { class: live ? "fine" : "notice" }, live ? "Each tool only makes a proposal. You still review and click Approve in the Proposals tab." : "Demo mode: the real checks run in your browser. Nothing is sent and the real menu is never touched."));

  // ----- This week -----
  const wkOut = h("div", { "aria-live": "polite" });
  section("week", "This week", "Two minutes: what is unreviewed, what sold out, what needs a re-check. Tick what you have reviewed.", wkOut);
  async function loadWeek() {
    try {
      const w = live ? await call("/api/owner/weekly") : E.weeklyReview(menu(), { soldLog: DEMO_SOLD, rechecks: session.rechecks });
      const picks = new Set();
      const btn = h("button", { type: "button", class: "btn-primary", disabled: true, onclick: async () => {
        try {
          if (live) { const r = await call("/api/owner/weekly", "POST", { reviewed: [...picks] }); await showProposal(res, { summary: "Mark allergens reviewed", lines: [...picks].map((i) => `${i}: owner reviewed allergens`), proposal: r.proposal }); ctx.onProposal?.(); }
          else await showProposal(res, { summary: "Mark allergens reviewed", ops: [...picks].map((id) => E.reviewedOp(id, today())) });
        } catch (e) { fail(res, e); }
      } }, "Make one proposal");
      const res = h("div");
      clear(wkOut).append(
        h("ul", { class: "stats-list" }, h("li", {}, `${w.unreviewed.length} items not yet reviewed by you (customers see "ask staff")`), h("li", {}, `${w.drafts.length} hidden drafts`), h("li", {}, `${w.estimated} of ${w.total} items have estimated nutrition`), h("li", {}, `${w.rechecks.length} supplier re-check alert${w.rechecks.length === 1 ? "" : "s"} open`)),
        w.soldPatterns.length ? h("p", {}, `Sold out most: ${w.soldPatterns.map((s) => `${s.name} (${s.times})`).join(", ")}`) : h("p", { class: "fine" }, "No sold-out data yet."),
        h("fieldset", {}, h("legend", {}, "Allergens I reviewed (first 8)"), w.unreviewed.slice(0, 8).map((u) => h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { e.target.checked ? picks.add(u.itemId) : picks.delete(u.itemId); btn.disabled = picks.size === 0; } }), h("span", {}, u.name)))),
        btn, res);
    } catch (e) { fail(wkOut, e); }
  }

  // ----- Supplier label -----
  const optionIds = live ? [] : menu().modifierGroups.flatMap((g) => g.options.filter((o) => /milk/.test(o.id)).map((o) => ({ id: o.id, name: o.name.en }))).filter((o, i, a) => a.findIndex((x) => x.id === o.id) === i);
  const prod = live ? h("input", { id: "label-product", type: "text", maxlength: 60, value: "Oat milk" }) : h("select", { id: "label-product" }, optionIds.map((o) => h("option", { value: o.id }, o.name)));
  const optId = h("input", { id: "label-option", type: "text", maxlength: 40, value: "oat-milk", "aria-describedby": "label-option-h" });
  const labelText = h("textarea", { id: "label-text", rows: 5, maxlength: 2000 }, DEMO_LABEL);
  const lbOut = h("div", { "aria-live": "polite" });
  section("label", "Supplier label", "Paste the new ingredient label. If it adds an allergen, every affected item is listed and a proposal is made. Nothing is removed automatically.",
    field(live ? "Product name" : "Product", prod), live ? field("Menu option id (optional)", optId) : null, field("Label text", labelText),
    h("button", { type: "button", class: "btn-primary", onclick: async () => {
      try {
        if (live) {
          const r = await call("/api/owner/recheck", "POST", { product: { name: prod.value, optionId: optId.value || undefined }, text: labelText.value });
          const aff = r.impact.affectedItems.map((a) => a.name?.en ?? a.itemId);
          clear(lbOut).append(h("div", { class: "alert", role: "alert" }, h("strong", {}, `Re-check: ${aff.length} item${aff.length === 1 ? "" : "s"} affected`), h("p", {}, aff.join(", "))), h("div", { id: "label-proposal" }));
          if (r.proposal) await showProposal(lbOut.querySelector("#label-proposal"), { summary: r.proposal.summary, lines: (r.proposal.review?.items ?? []).map((l) => l.text), proposal: r.proposal });
          ctx.onProposal?.();
        } else {
          const m = menu(), id = prod.value, name = optionIds.find((o) => o.id === id)?.name ?? id;
          const imp = E.labelImpact(m, { name, optionId: id }, E.parseLabel(labelText.value));
          session.rechecks = imp.needsRecheck ? [{ id: `demo-${id}`, product: name, affected: imp.affectedItems.map((a) => ({ itemId: a.itemId, name: a.name.en })) }] : [];
          const aff = imp.affectedItems.map((a) => a.name.en);
          clear(lbOut).append(imp.needsRecheck ? h("div", { class: "alert", role: "alert" }, h("strong", {}, `Re-check needed: ${name} changed. ${aff.length} item${aff.length === 1 ? "" : "s"} affected`), h("p", {}, aff.join(", ")), imp.optionMayContain.length ? h("p", {}, `Label says it may contain: ${imp.optionMayContain.join(", ")}. Customers see "ask staff".`) : null)
            : h("p", { class: "notice" }, "No new allergens or sensitivities on this label."), h("div", { id: "label-proposal" }));
          await showProposal(lbOut.querySelector("#label-proposal"), { summary: `${name}: new supplier label`, ops: imp.operations });
          loadWeek();
        }
      } catch (e) { fail(lbOut, e); }
    } }, "Check this label"), lbOut);

  // ----- Read a supplier label (AI vision; demo = sample only) -----
  const lrOut = h("div", { "aria-live": "polite", id: "labelread-out" });
  const showReading = async (r) => {
    const rd = r.reading, imp = r.impact;
    const row = (k, list) => (list.length ? h("li", {}, h("strong", {}, `${k}: `), list.map((x) => `${x.id} (“${x.quote}”)`).join("; ")) : null);
    const E2 = live ? null : E;
    const affected = imp ? imp.items.map((i) => h("li", { class: i.needsChange ? "" : "fine" }, `${i.name.en} · ${i.where === "recipe" ? "base recipe" : "option"} · ${i.needsChange ? i.changes.filter((c) => !c.already).map((c) => `${c.kind === "contains" ? "Contains" : "May contain"}: + ${c.allergen}`).join(", ") : "already lists this"}`)) : [];
    const card = h("div", { class: "label-read", id: "labelread-result" },
      ...r.warnings.map((w) => h("p", { class: "notice", role: "note" }, `⚠ ${w}`)),
      h("p", { class: "fine" }, r.source === "sample" ? "Source: sample (no AI call)" : "Source: Claude vision (sonnet)"),
      h("h4", {}, "What the label says"),
      h("ul", { class: "stats-list", id: "labelread-fields" }, h("li", {}, h("strong", {}, "Product: "), `${rd.productName.value} (“${rd.productName.quote}”)`),
        h("li", {}, h("strong", {}, "Ingredients: "), rd.ingredients.join(", ") || "none read"),
        row("Contains", rd.contains), row("May contain / facility", rd.mayContain), row("Other ingredients", rd.sensitivities), row("May contain (other)", rd.maySensitivities)),
      imp ? h("div", {}, h("h4", {}, `Allergen diff on the menu: ${imp.counts.items} item${imp.counts.items === 1 ? "" : "s"}, ${imp.counts.options} option${imp.counts.options === 1 ? "" : "s"} affected, ${imp.counts.itemsChanged} need a change`),
        h("ul", { class: "item-diff", id: "labelread-affected" }, affected)) : null);
    clear(lrOut).append(card);
    const prop = h("div", { id: "labelread-proposal" });
    if (imp?.operations.length) {
      card.append(h("button", { type: "button", class: "btn-primary", id: "labelread-create", onclick: async (e) => {
        const btn = e.currentTarget;
        try {
          if (live) {
            const p = await call("/api/owner/label-read", "POST", { action: "propose", reading: rd, target: r.target ?? undefined });
            await showProposal(prop, { summary: p.proposal?.summary ?? "Label proposal", lines: (p.proposal?.review?.items ?? []).map((l) => l.text), proposal: p.proposal });
            ctx.onProposal?.();
          } else await showProposal(prop, { summary: `${rd.productName.value}: label read, update allergens`, ops: imp.operations });
          btn.disabled = true;
        } catch (err) { fail(prop, err); }
      } }, "Create proposal"), h("p", { class: "fine" }, "Nothing changes until the owner clicks Approve in the Proposals tab. The owner reviews every new allergen fact."), prop);
    } else card.append(h("p", { class: "fine" }, imp ? "Every affected item already shows these allergens. Nothing to propose." : "Pick the menu ingredient this product is, then run the Supplier label tool above."));
    void E2;
  };
  const fileIn = h("input", { type: "file", id: "labelread-file", accept: "image/jpeg,image/png,image/webp", class: "file-input" });
  const sample = async () => {
    try {
      const r = live ? await call("/api/owner/label-read", "POST", { action: "read", useSample: true })
        : (() => { const v = E.validateReading(E.SAMPLE_READING); const t = E.readingImpact(menu(), v.reading, null); return { source: "sample", reading: v.reading, target: t.target, impact: t.impact, warnings: ["Read by AI from your photo. Check every line against the label before you approve anything.", "SAMPLE: a made-up fictional label for the demo. No photo was read and no AI call was made."] }; })();
      await showReading(r);
    } catch (e) { fail(lrOut, e); }
  };
  const readFile = async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return fail(lrOut, "Use a JPEG, PNG or WebP photo.");
    if (f.size > 3 * 1024 * 1024) return fail(lrOut, "That photo is over 3 MB. Take a smaller one.");
    try {
      const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(f); });
      clear(lrOut).append(h("p", { class: "fine", role: "status" }, "Reading the label…"));
      await showReading(await call("/api/owner/label-read", "POST", { action: "read", image: data, mediaType: f.type }));
    } catch (e) { fail(lrOut, e); }
  };
  section("labelread", "Read a supplier label (AI)", live ? "Upload a photo of the label. Claude reads what is printed, with the exact words as proof, and the menu items and options it touches are listed. Nothing is stored and nothing changes until you approve a proposal." : "Demo: uses a made-up sample label, no photo and no AI call.",
    h("img", { src: "/demo/sample-supplier-label.svg", alt: "A made-up supplier label drawn for this demo: Sample caramel syrup by Sunny Example Co., ingredients, Contains tree nuts (almond), May contain soy.", width: 300, height: 400, class: "sample-photo" }),
    live ? h("label", { class: "stack", for: "labelread-file" }, "Photo of the label (JPEG, PNG or WebP, up to 3 MB)", fileIn) : null,
    live ? h("button", { type: "button", class: "btn-primary", id: "labelread-go", onclick: readFile }, "Read the label") : null,
    h("button", { type: "button", class: "btn-secondary", id: "labelread-sample", onclick: sample }, "Use sample label"), lrOut);

  // ----- Photo import -----
  const imgOut = h("div", { "aria-live": "polite" }), rowsTa = h("textarea", { id: "import-rows", rows: 7, maxlength: 3000 }, live ? "" : DEMO_ROWS);
  section("import", "Photo to menu", live ? "Type or paste the rows read from a menu photo (name | price). Reading a photo with Claude vision goes through the console agents and is optional (ADR 0015). Every row becomes a hidden, unconfirmed draft." : "The sample menu photo below is an original illustration. The demo shows the rows an assistant would read from it. Every row becomes a hidden, unconfirmed draft the owner must complete and approve.",
    live ? null : h("img", { src: "/demo/sample-menu-photo.svg", alt: "Illustration of a chalkboard menu: Cortadito, Cafe con leche, Guava pastelito, Oat milk latte, Empanada, Flan, with prices.", width: 400, height: 300, class: "sample-photo" }),
    field("Rows read from the photo (name | price)", rowsTa),
    h("button", { type: "button", class: "btn-primary", onclick: async () => {
      const rows = rowsTa.value.split(/\r?\n/).map((l) => l.split("|").map((x) => x.trim())).filter((r) => r[0]).map(([name, price]) => ({ name, price: Number(String(price).replace("$", "")) }));
      try {
        if (live) { const r = await call("/api/owner/import", "POST", { rows }); await showProposal(imgOut, { summary: r.proposal?.summary ?? "Photo import", lines: (r.proposal?.review?.items ?? []).map((l) => l.text), proposal: r.proposal }); ctx.onProposal?.(); }
        else { const d = E.importDraft(menu(), rows, { today: today() }); await showProposal(imgOut, { summary: `Photo import: ${d.lines.length} new draft item${d.lines.length === 1 ? "" : "s"}`, ops: d.operations }); if (d.skipped.length) imgOut.append(h("p", { class: "fine" }, `Skipped (already on the menu or unreadable): ${d.skipped.map((s) => s.name ?? s).join(", ")}`)); }
      } catch (e) { fail(imgOut, e); }
    } }, "Make draft items"), imgOut);

  // ----- Square -----
  const sqOut = h("div", { "aria-live": "polite" });
  section("square", "Square POS sync", "Reads your Square catalog (read only; never writes to Square) and turns price differences and new POS items into a proposal. New items arrive hidden and unconfirmed.",
    h("button", { type: "button", class: "btn-primary", onclick: async () => {
      try {
        if (live) { const r = await call("/api/square/sync", "POST", {}); await showProposal(sqOut, { summary: `Square sync: ${r.posItems} POS items read`, lines: r.lines.map((l) => (l.kind === "price" ? `Price: ${l.name} ${l.size} $${l.from} to $${l.to}` : `New POS item: ${l.name} $${l.price}`)), proposal: r.proposal }); ctx.onProposal?.(); }
        else {
          const m = menu(), pick = m.items.slice(0, 2);
          const catalog = { objects: [...pick.map((it, i) => ({ type: "ITEM", id: `SQ${i}`, item_data: { name: it.name.en, variations: [{ type: "ITEM_VARIATION", id: `V${i}`, item_variation_data: { name: it.sizes[0].label?.en ?? "Regular", price_money: { amount: Math.round((it.sizes[0].price + 0.25) * 100), currency: "USD" } } }] } })), { type: "ITEM", id: "SQN", item_data: { name: "Pistachio Cronut", variations: [{ type: "ITEM_VARIATION", id: "VN", item_variation_data: { name: "Regular", price_money: { amount: 575, currency: "USD" } } }] } }] };
          const d = E.squareDiff(m, E.parseSquareCatalog(catalog), { today: today() });
          await showProposal(sqOut, { summary: `Square sync (sample catalog): ${d.lines.length} difference${d.lines.length === 1 ? "" : "s"}`, ops: d.operations });
        }
      } catch (e) { fail(sqOut, e); }
    } }, live ? "Sync from Square (sandbox unless set to production)" : "Sync from a sample Square catalog"), sqOut);

  // ----- Audit -----
  const auOut = h("div", { "aria-live": "polite", id: "audit-out" });
  section("audit", "Allergen audit report", live ? "Every approved change that touched allergens, may-contain or sensitivities: who asked, which agent, who approved, when, which commit." : "In the demo, this lists the allergen changes between the real menu and your sandbox menu. Approve something above, then reload this list.",
    h("button", { type: "button", class: "btn-secondary", onclick: loadAudit }, "Load the report"), h("button", { type: "button", class: "btn-secondary no-print", onclick: () => window.print() }, "Print"), auOut);
  async function loadAudit() {
    try {
      let rows;
      if (live) rows = (await call("/api/owner/audit")).entries.map((e) => ({ at: new Date(e.at).toLocaleString(), who: `${e.agent} / approved by ${e.approvedBy}`, ref: e.commitSha?.slice(0, 7), changes: e.changes }));
      else rows = [{ at: new Date().toLocaleString(), who: "Demo sandbox / approved in this browser", ref: "demo", changes: E.allergenChanges(ctx.baseMenu(), menu()) }].filter((r) => r.changes.length);
      clear(auOut).append(rows.length ? h("table", { class: "audit-table" }, h("caption", {}, "Allergen changes"), h("thead", {}, h("tr", {}, ["When", "Who", "Commit", "What changed"].map((c) => h("th", { scope: "col" }, c)))),
        h("tbody", {}, rows.map((r) => h("tr", {}, h("td", {}, r.at), h("td", {}, r.who), h("td", {}, r.ref ?? ""), h("td", {}, r.changes.slice(0, 12).map((c) => h("div", {}, `${c.name}: ${c.kind}${c.field ? ` ${c.field} ${[].concat(c.from ?? []).join(", ") || "none"} to ${[].concat(c.to ?? []).join(", ") || "none"}` : ""}`)))))) ) : h("p", { class: "fine" }, "No allergen changes recorded yet."));
    } catch (e) { fail(auOut, e); }
  }

  // ----- Insights -----
  const inOut = h("div", { "aria-live": "polite" });
  const optBox = h("input", { type: "checkbox", id: "insights-optin", checked: false, onchange: (e) => { session.optIn = e.target.checked; drawInsights(); } });
  section("insights", "Anonymous insights", "Opt-in and OFF by default. Only counts: which allergen filters get used and which searches are popular. No names, accounts, devices or free text. Turning it on is the owner's decision (ADR 0016).",
    live ? null : h("label", { class: "check" }, optBox, h("span", {}, "Turn on the demo data (on this device only)")), inOut);
  async function drawInsights() {
    try {
      if (live) {
        const r = await call("/api/insights");
        clear(inOut).append(r.enabled ? h("pre", { class: "fine" }, JSON.stringify(r.days, null, 1)) : h("p", { class: "notice" }, "Insights are OFF. To turn them on, set INSIGHTS_ENABLED=1 in Netlify (see docs/setup.md)."));
      } else clear(inOut).append(session.optIn ? h("ul", { class: "stats-list" }, h("li", {}, "Allergen filters used this week: milk 14, tree nuts 9, wheat 7, sesame 3"), h("li", {}, "Top searches: iced, guava, oat, vegan"), h("li", {}, "Demo numbers, not real customers.")) : h("p", { class: "notice" }, "Off. Nothing is counted or sent."));
    } catch (e) { fail(inOut, e); }
  }
  if (!live) add(box, h("p", {}, h("button", { type: "button", class: "btn-secondary", onclick: () => ctx.reset?.() }, "Reset the demo")));
  await loadWeek(); await drawInsights();
}
