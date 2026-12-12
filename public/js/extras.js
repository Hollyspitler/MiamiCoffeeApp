// Class-demo and growth pages, loaded on demand (#class, #present, #ticket, #staff, #health, #tent). DOM APIs and textContent only.
// Nothing here calls the agents API, GitHub or Supabase. The only network call is the anonymous poll (/api/poll): a device id made
// in this browser, one vote per device. Allergy lists, quiz scores and health-score inputs never leave the device.
import { h, add, clear } from "./dom.js";
import { t, ALLERGENS, AVOIDABLE, itemText, fdaRound, containsLine, mayContainLine, groupsById } from "./menu-core.js";
import { lab } from "./lab-strings.js";
import { xs } from "./extras-strings.js";
import { encodeAvoid, decodeAvoid, ticketUrl, QUIZ, CHECKLIST, scoreQuiz, parseRows, healthScore, SAMPLES } from "./extras-core.js";

const timers = [];
const every = (ms, fn) => timers.push(setInterval(() => { if (document.visibilityState === "visible") fn(); }, ms));
export const stopExtras = () => { while (timers.length) clearInterval(timers.pop()); };

// QR code as inline SVG (matrix from the bundled qrcode-generator). Falls back to the URL text if the library cannot load.
async function qr(text, label, px = 220) {
  try {
    const { default: matrix } = await import("../vendor/qrcode.js");
    const m = matrix(text), q = 4, n = m.size + q * 2, NS = "http://www.w3.org/2000/svg";
    let d = "";
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.dark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${n} ${n}`); svg.setAttribute("width", px); svg.setAttribute("height", px);
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); svg.setAttribute("class", "qr");
    const bg = document.createElementNS(NS, "rect"); bg.setAttribute("width", n); bg.setAttribute("height", n); bg.setAttribute("fill", "#fff");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "#000");
    svg.append(bg, p);
    return svg;
  } catch { return h("p", { class: "fine" }, text); }
}
const words = (ids, lang) => ids.map((a) => t(lang).allergens[a] ?? a).join(", ");
const printBtn = (label) => h("button", { type: "button", class: "btn-secondary no-print", onclick: () => window.print() }, label);

// ---------- allergy ticket ----------
async function ticket(box, ctx, arg) {
  const X = xs(ctx.lang), origin = ctx.origin;
  const reading = arg != null && arg !== "";
  const ids = reading ? decodeAvoid(arg) : ctx.saved();
  if (reading && !ids) return add(box, h("p", { class: "notice", role: "alert" }, X.ticketBad));
  if (!ids?.length) return add(box, h("p", { class: "notice" }, reading ? X.ticketReadEmpty : X.ticketNone), reading ? null : h("button", { type: "button", class: "btn-primary", onclick: (e) => ctx.openPicker(e.currentTarget) }, X.ticketPick));
  const code = encodeAvoid(ids), url = ticketUrl(origin, ids);
  const card = h("article", { class: "ticket-card", "aria-labelledby": "ticket-h" },
    h("h3", { id: "ticket-h" }, reading ? X.ticketReadTitle : X.ticketTitle),
    h("p", { class: "ticket-code", "aria-label": `${X.ticketCode} ${code.split("").join(" ")}` }, h("span", { class: "fine" }, `${X.ticketCode} `), h("strong", { id: "ticket-code" }, code)),
    h("div", { id: "ticket-qr", class: "qr-box" }),
    ...["en", "es", "ht"].map((lg) => h("div", { class: "ticket-lang", lang: lg },
      h("p", {}, h("strong", {}, `${xs(lg).ticketAvoids}: `), words(ids, lg)), h("p", {}, xs(lg).ticketSay))),
    h("p", { class: "fine" }, X.ticketConfirm), h("p", { class: "fine" }, X.ticketScan), h("p", { class: "fine" }, X.ticketOnDevice));
  add(box, card, printBtn(X.ticketPrint));
  $qr(card.querySelector("#ticket-qr"), url, X.qrAlt(url), 200);
}
const $qr = async (slot, url, label, px) => slot.append(await qr(url, label, px));

// ---------- staff checklist and quiz ----------
function staff(box, ctx) {
  const X = xs(ctx.lang), lang = ctx.lang;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
  const checked = read("staffChecklist", []);
  add(box, h("p", { class: "fine" }, X.staffIntro), h("h3", {}, X.checklistTitle),
    h("ul", { class: "checklist" }, CHECKLIST[lang].map((txt, i) => h("li", {}, h("label", { class: "check" },
      h("input", { type: "checkbox", checked: checked.includes(i), onchange: (e) => { const cur = new Set(read("staffChecklist", [])); e.target.checked ? cur.add(i) : cur.delete(i); localStorage.setItem("staffChecklist", JSON.stringify([...cur])); } }), h("span", {}, txt))))));
  const form = h("form", { class: "quiz", "aria-labelledby": "quiz-h" }, h("h3", { id: "quiz-h" }, X.quizTitle));
  const result = h("div", { id: "quiz-result", role: "status" });
  QUIZ.forEach((q, i) => form.append(h("fieldset", { class: "q" }, h("legend", {}, `${i + 1}. ${q.q[lang]}`),
    q.o[lang].map((o, j) => h("label", { class: "check" }, h("input", { type: "radio", name: `q${i}`, value: j }), h("span", {}, o))), h("p", { class: "why fine", id: `why-${i}`, hidden: true }))));
  const best = read("staffQuizBest", null);
  if (best != null) result.append(h("p", { class: "fine" }, X.quizBest(best, QUIZ.length)));
  form.append(h("button", { type: "submit", class: "btn-primary" }, X.quizSubmit), result, h("p", { class: "fine" }, X.quizStay));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const answers = QUIZ.map((_, i) => { const v = form.querySelector(`input[name=q${i}]:checked`); return v ? Number(v.value) : null; });
    if (answers.includes(null)) { clear(result).append(h("p", { class: "notice", role: "alert" }, X.quizAnswerAll)); return; }
    const n = scoreQuiz(answers);
    QUIZ.forEach((q, i) => { const w = form.querySelector(`#why-${i}`); w.hidden = false; w.textContent = `${answers[i] === q.a ? "✓" : "✗"} ${q.why[lang]}`; });
    localStorage.setItem("staffQuizBest", JSON.stringify(Math.max(n, read("staffQuizBest", 0))));
    clear(result).append(h("p", { class: "quiz-score" }, h("strong", {}, X.quizScore(n, QUIZ.length))));
  });
  add(box, form);
}

// ---------- menu health score ----------
function health(box, ctx) {
  const X = xs(ctx.lang);
  const ta = h("textarea", { id: "health-input", rows: 11, maxlength: 3000, spellcheck: "false", "aria-describedby": "health-format" });
  const out = h("div", { id: "health-out", role: "status" });
  const run = () => {
    const rows = parseRows(ta.value).slice(0, 10);
    if (!rows.length) return clear(out).append(h("p", { class: "notice", role: "alert" }, X.healthEmpty));
    const r = healthScore(rows);
    clear(out).append(h("div", { class: "score-card" },
      h("p", { class: "score-num" }, h("strong", { id: "health-score" }, String(r.score)), h("span", { class: "fine" }, ` ${X.healthOf}`)),
      h("p", { class: "fine" }, X.healthRows(r.count)),
      h("ul", { class: "score-parts" }, Object.entries(r.parts).map(([k, v]) => h("li", {}, h("label", {}, `${X.healthParts[k]}: ${v}%`, h("progress", { max: 100, value: v }))))),
      r.tips.length ? h("ul", { class: "tips" }, r.tips.map((k) => h("li", {}, X.healthTips[k]))) : null,
      h("p", { class: "fine" }, X.healthPrivate), h("p", {}, X.healthCta)));
  };
  const mine = () => (ctx.menu()?.items ?? []).slice(0, 10).map((i) => `${itemText(i.name, "en")} | ${i.allergens.length ? i.allergens.join(", ") : "none"} | ${fdaRound(i.sizes?.[0]?.calories ?? i.calories ?? 0)} | ${i.name.ht ? "en,es,ht" : "en,es"} | ${i.allergensReviewed?.date ?? ""}`).join("\n");
  add(box, h("p", {}, X.healthIntro), h("p", { class: "fine", id: "health-format" }, X.healthFormat), ta,
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn-secondary", onclick: () => { ta.value = SAMPLES.weak; run(); } }, X.healthSampleWeak),
      h("button", { type: "button", class: "btn-secondary", onclick: () => { ta.value = SAMPLES.good; run(); } }, X.healthSampleGood),
      h("button", { type: "button", class: "btn-secondary", onclick: () => { ta.value = mine(); run(); } }, X.healthSampleMine)),
    h("button", { type: "button", class: "btn-primary", onclick: run }, X.healthRun), out);
  ta.setAttribute("aria-label", X.healthTitle);
}

// ---------- table tents and allergy card (print) ----------
async function tent(box, ctx) {
  const X = xs(ctx.lang), site = ctx.site ?? {}, a = site.address, origin = ctx.origin;
  const addr = a ? `${a.street}, ${a.city}, ${a.region} ${a.postalCode ?? ""}`.trim() : "";
  const half = (title, slots) => h("article", { class: "print-card" }, h("h3", {}, title), ...slots);
  const t1 = h("div", { class: "qr-box" }), t2 = h("div", { class: "qr-box" }), t3 = h("div", { class: "qr-box" });
  add(box, h("p", { class: "no-print" }, X.tentIntro), printBtn(X.tentPrint),
    h("div", { class: "print-sheet" },
      half(`${site.name ?? "Miami Coffee Co."} · ${X.tentTent}`, [h("div", { class: "tent-grid" },
        h("figure", {}, t1, h("figcaption", {}, X.tentScanMenu)), h("figure", {}, t2, h("figcaption", {}, X.tentScanAllergy))),
        ...["en", "es", "ht"].map((lg) => h("p", { lang: lg }, xs(lg).tentLine)), addr ? h("p", { class: "fine" }, addr) : null]),
      half(`${X.tentCardTitle}`, [h("p", {}, X.tentCardBody), h("div", { class: "tent-grid" }, h("figure", {}, t3, h("figcaption", {}, X.tentScanAllergy)),
        h("div", {}, h("p", {}, words(AVOIDABLE.slice(0, 9), ctx.lang)), h("p", { class: "fine" }, words(AVOIDABLE.slice(9), ctx.lang)))),
        h("p", { class: "fine" }, X.tentCardAsk), addr ? h("p", { class: "fine" }, addr) : null, site.phone ? h("p", { class: "fine" }, site.phone) : null])));
  const [q1, q2] = [`${origin}/`, `${origin}/#allergy`];
  t1.append(await qr(q1, X.qrAlt(q1), 180)); t2.append(await qr(q2, X.qrAlt(q2), 180)); t3.append(await qr(q2, X.qrAlt(q2), 180));
}

// ---------- poll ----------
const deviceId = () => {
  let v = localStorage.getItem("pollDevice");
  if (!/^[a-f0-9]{32}$/.test(v ?? "")) { v = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("pollDevice", v); }
  return v;
};
async function pollGet() { const r = await fetch("/api/poll", { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); }
function bars(box, data, ctx, X) {
  const max = Math.max(1, ...Object.values(data.counts));
  clear(box).append(h("p", { class: "fine" }, `${X.presentRound(data.round)} · ${X.presentTotal(data.total)}`),
    h("ul", { class: "poll-bars" }, data.options.map((id) => {
      const it = ctx.menu()?.items.find((i) => i.id === id);
      return h("li", {}, h("span", { class: "poll-name" }, it ? itemText(it.name, ctx.lang) : id), h("span", { class: "poll-count" }, X.votes(data.counts[id])),
        h("progress", { max, value: data.counts[id], "aria-label": `${it ? itemText(it.name, ctx.lang) : id}: ${X.votes(data.counts[id])}` }));
    })));
}
async function voteBox(box, ctx) {
  const X = xs(ctx.lang), msg = h("p", { role: "status", class: "fine", id: "vote-msg" }), list = h("div", { id: "vote-list" });
  add(box, h("section", { class: "vote", "aria-labelledby": "vote-h" }, h("h3", { id: "vote-h" }, X.voteTitle), h("p", { class: "fine" }, X.voteHint), list, msg));
  const show = (data) => bars(list, data, ctx, X);
  const send = async (option) => {
    try {
      const r = await fetch("/api/poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ option, voter: deviceId() }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok || r.status === 409) { localStorage.setItem("pollVoted", String(data.round)); show(data); msg.textContent = r.ok ? X.voteThanks : X.voteAlready; }
      else msg.textContent = r.status === 429 ? X.voteFull : X.voteOffline;
    } catch { msg.textContent = X.voteOffline; }
  };
  try {
    const data = await pollGet();
    if (localStorage.getItem("pollVoted") === String(data.round)) { show(data); msg.textContent = X.voteAlready; return; }
    clear(list).append(h("ul", { class: "vote-options" }, data.options.map((id) => {
      const it = ctx.menu()?.items.find((i) => i.id === id), name = it ? itemText(it.name, ctx.lang) : id;
      return h("li", {}, it?.photo?.src ? h("img", { src: it.photo.src, alt: "", width: 64, height: 64, loading: "lazy" }) : null, h("span", { class: "poll-name" }, name),
        h("button", { type: "button", class: "btn-secondary", "aria-label": `${X.voteBtn}: ${name}`, onclick: () => send(id) }, X.voteBtn));
    })));
  } catch { msg.textContent = X.voteOffline; }
}

// ---------- Mystery Cup (class game) ----------
// The server never sends the answer before the presenter reveals it. A phone keeps its own guess in localStorage only, to tell the
// player "you missed milk" after the reveal; the server stores just a list of allergens per hashed device, never a name.
const myGuess = () => { try { return JSON.parse(localStorage.getItem("mysteryGuess") ?? "null"); } catch { return null; } };
const buildCard = (m, ctx, L) => {
  const menu = ctx.menu(), it = menu?.items.find((i) => i.id === m.build.itemId);
  const groups = menu ? groupsById(menu) : new Map();
  const size = it?.sizes.find((z) => z.id === m.build.sizeId);
  const picks = Object.entries(m.build.selections ?? {}).flatMap(([gid, ids]) => ids.map((id) => {
    const g = groups.get(gid), o = g?.options.find((x) => x.id === id);
    return o ? `${itemText(g.name, ctx.lang)}: ${itemText(o.name, ctx.lang)}` : null;
  })).filter(Boolean);
  return h("div", { class: "mystery-build", id: "mystery-build" },
    h("p", { class: "mystery-item" }, it ? itemText(it.name, ctx.lang) : m.build.itemId),
    size ? h("p", { class: "fine" }, `${L.sizeWord}: ${itemText(size.label, ctx.lang)}`) : null,
    picks.length ? h("p", { class: "fine" }, L.base) : null,
    picks.length ? h("ul", { class: "mystery-picks" }, picks.map((x) => h("li", {}, x))) : null);
};
const resultBlock = (m, ctx, L, big = false) => {
  const r = m.result, tl = t(ctx.lang), mine = myGuess();
  const words = (ids) => ids.map((a) => tl.allergens[a] ?? a).join(", ");
  const you = [];
  if (mine && mine.round === m.round && !big) {
    const missed = r.contains.filter((a) => !mine.guess.includes(a)), extra = mine.guess.filter((a) => !r.contains.includes(a));
    you.push(h("p", { class: "mystery-you", id: "mystery-you" }, !missed.length && !extra.length ? `✓ ${L.youExact}` : [missed.length ? L.youMissed(words(missed)) : "", extra.length ? ` ${L.youExtra(words(extra))}` : ""].join("")));
  }
  const max = Math.max(1, ...Object.values(r.perAllergen));
  return h("div", { class: "mystery-result", id: "mystery-result" },
    h("h4", {}, L.answerTitle),
    h("p", { class: "mystery-answer", id: "mystery-answer" }, containsLine(r.contains, ctx.lang)), r.may.length ? h("p", {}, mayContainLine({ mayContain: r.may }, ctx.lang)) : null,
    h("p", { class: "fine" }, L.confirm),
    r.total ? h("ul", { class: "mystery-counts", id: "mystery-counts" }, h("li", {}, L.exact(r.exact, r.total)), h("li", {}, L.missed(r.missedSome)), h("li", {}, L.extra(r.extraOnly))) : h("p", {}, L.nobody),
    big && r.total ? h("div", {}, h("p", { class: "fine" }, L.perAllergen), h("ul", { class: "poll-bars" }, ALLERGENS.filter((a) => r.perAllergen[a] || r.contains.includes(a)).map((a) =>
      h("li", {}, h("span", { class: "poll-name" }, `${tl.allergens[a]}${r.contains.includes(a) ? " ✓" : ""}`), h("span", { class: "poll-count" }, String(r.perAllergen[a])), h("progress", { max, value: r.perAllergen[a], "aria-label": `${tl.allergens[a]}: ${r.perAllergen[a]}` }))))) : null,
    ...you);
};
async function mysteryBox(box, ctx) {
  const L = lab(ctx.lang).mystery, tl = t(ctx.lang);
  const body = h("div", { id: "mystery-body", "aria-live": "polite" }), msg = h("p", { class: "fine", role: "status", id: "mystery-msg" });
  add(box, h("section", { class: "vote mystery", id: "mystery-box", "aria-labelledby": "mystery-h" }, h("h3", { id: "mystery-h" }, L.title), body, msg));
  let shown = "";
  const form = (m) => {
    const boxes = ALLERGENS.map((a) => h("label", { class: "allergen-opt" }, h("input", { type: "checkbox", name: "mg", value: a }), h("span", {}, tl.allergens[a].charAt(0).toUpperCase() + tl.allergens[a].slice(1))));
    const none = h("label", { class: "allergen-opt" }, h("input", { type: "checkbox", name: "mg", value: "none", id: "mystery-none" }), h("span", {}, L.noneLabel));
    const f = h("form", { class: "mystery-form", id: "mystery-form" }, h("fieldset", { class: "allergen-group" }, h("legend", { class: "allergen-group-title" }, L.intro), h("div", { class: "allergen-grid" }, [...boxes, none])),
      h("button", { type: "submit", class: "btn-primary", id: "mystery-submit" }, L.submit));
    f.addEventListener("change", (e) => {
      if (e.target.value === "none" && e.target.checked) for (const c of f.querySelectorAll("input[name=mg]")) { if (c !== e.target) c.checked = false; }
      else if (e.target.checked) f.querySelector("#mystery-none").checked = false;
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const guess = [...f.querySelectorAll("input[name=mg]:checked")].map((c) => c.value);
      if (!guess.length) { msg.textContent = L.pickFirst; return; }
      try {
        const r = await fetch("/api/poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mystery: "guess", guess, voter: deviceId() }) });
        const data = await r.json().catch(() => ({}));
        if (r.ok) { localStorage.setItem("mysteryGuess", JSON.stringify({ round: m.round, guess: guess.includes("none") ? [] : guess })); msg.textContent = L.sent; }
        else if (r.status === 409 && data.alreadyGuessed) msg.textContent = L.already;
        else if (r.status === 409) msg.textContent = L.late;
        else msg.textContent = r.status === 429 ? L.full : L.offline;
        shown = ""; tick();
      } catch { msg.textContent = L.offline; }
    });
    return f;
  };
  const render = (m) => {
    const mine = myGuess(), done = mine?.round === m.round;
    const key = !m.active ? "off" : `${m.round}:${m.revealed ? "r" : done ? "g" : "q"}`;
    if (key === shown) return;
    shown = key;
    if (!m.active) { clear(body).append(h("p", {}, L.waiting)); return; }
    clear(body);
    add(body, buildCard(m, ctx, L));
    if (m.revealed) add(body, resultBlock(m, ctx, L));
    else if (done) { add(body, h("p", { id: "mystery-sent" }, L.sent)); }
    else add(body, form(m));
  };
  const tick = async () => {
    try { const r = await fetch("/api/poll", { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(); render((await r.json()).mystery ?? { active: false }); }
    catch { if (!shown) { clear(body).append(h("p", {}, L.offline)); } }
  };
  await tick();
  every(3000, tick);
}
async function mysteryPresenter(box, ctx) {
  const L = lab(ctx.lang).mystery;
  const code = h("input", { id: "mystery-code", type: "password", autocomplete: "off", maxlength: 100 });
  const stage = h("div", { id: "mystery-stage", "aria-live": "polite", class: "mystery-stage" }), msg = h("p", { class: "fine", role: "status", id: "mystery-pmsg" });
  const act = async (mystery) => {
    if (!code.value) { msg.textContent = L.codeNeeded; return; }
    try {
      const r = await fetch("/api/poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mystery, code: code.value }) });
      msg.textContent = r.ok ? "" : L.wrongCode;
      if (r.ok) draw((await r.json()).mystery);
    } catch { msg.textContent = L.offlinePresent; }
  };
  add(box, h("section", { class: "present-mystery no-print", id: "mystery-present", "aria-labelledby": "mp-h" }, h("h3", { id: "mp-h" }, L.presenterTitle),
    h("label", { for: "mystery-code" }, L.code), code,
    h("div", { class: "form-actions" }, h("button", { type: "button", class: "btn-primary", id: "mystery-start", onclick: () => act("start") }, L.start),
      h("button", { type: "button", class: "btn-secondary", id: "mystery-reveal", onclick: () => act("reveal") }, L.reveal)), msg, stage));
  const draw = (m) => {
    clear(stage);
    if (!m?.active) return;
    add(stage, h("p", { class: "fine" }, `${L.roundN(m.round)} · ${L.guessesIn(m.guesses)}`), buildCard(m, ctx, L), m.revealed ? resultBlock(m, ctx, L, true) : h("p", { class: "fine" }, L.hidden));
  };
  const tick = async () => { try { const r = await fetch("/api/poll", { signal: AbortSignal.timeout(5000) }); if (r.ok) draw((await r.json()).mystery); } catch { /* the vote panel shows the offline message */ } };
  await tick();
  every(3000, tick);
}

// ---------- class hub (what attendees open) and presenter screen ----------
async function classHub(box, ctx) {
  const X = xs(ctx.lang);
  add(box, h("p", {}, X.classIntro), h("ol", { class: "class-steps" }, X.classSteps.map(([href, title, sub]) => h("li", {}, h("a", { href, class: "more-link" }, h("span", {}, title), h("span", { class: "fine" }, sub), h("span", { class: "chev", "aria-hidden": "true" }, "›"))))));
  await mysteryBox(box, ctx);
  await voteBox(box, ctx);
}
async function present(box, ctx) {
  const X = xs(ctx.lang), url = `${ctx.origin}/#class`, short = `${location.host}/#class`;
  const results = h("div", { id: "present-results", "aria-live": "polite" }), msg = h("p", { role: "status", class: "fine", id: "present-msg" });
  const code = h("input", { id: "present-code", type: "password", autocomplete: "off", maxlength: 100, "aria-label": X.presentCode });
  const slot = h("div", { class: "qr-box qr-big" });
  add(box, h("div", { class: "present-grid" },
    h("section", { "aria-labelledby": "join-h" }, h("h3", { id: "join-h" }, X.presentJoin), slot, h("p", { class: "present-url" }, h("span", { class: "fine" }, `${X.presentOr} `), h("strong", { id: "present-url" }, short))),
    h("section", { "aria-labelledby": "res-h" }, h("h3", { id: "res-h" }, X.presentNow), results, msg)),
    h("details", { class: "no-print present-reset" }, h("summary", {}, X.presentReset), h("label", { for: "present-code" }, X.presentCode), code,
      h("button", { type: "button", class: "btn-secondary", onclick: async () => {
        try {
          const r = await fetch("/api/poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reset: true, code: code.value }) });
          if (!r.ok) { msg.textContent = X.presentWrong; return; }
          code.value = ""; msg.textContent = X.presentDone; bars(results, await r.json(), ctx, X);
        } catch { msg.textContent = X.presentOffline; }
      } }, X.presentResetBtn)));
  slot.append(await qr(url, X.qrAlt(url), 320));
  const tick = async () => { try { bars(results, await pollGet(), ctx, X); if (msg.textContent === X.presentOffline) msg.textContent = ""; } catch { msg.textContent = X.presentOffline; } };
  await tick();
  stopExtras(); every(3000, tick);
  await mysteryPresenter(box, ctx);
}

export const TITLES = { class: "navClass", present: "presentTitle", ticket: "ticketTitle", staff: "staffTitle", health: "healthTitle", tent: "tentTitle" };
const PAGES = { class: classHub, present, ticket, staff, health, tent };
export async function renderExtra(name, ctx, arg) {
  stopExtras();
  const box = clear(document.getElementById("extra-body"));
  document.getElementById("extra-heading").textContent = xs(ctx.lang)[TITLES[name]] ?? "";
  await PAGES[name](box, ctx, arg);
}
