// Agent Console (super_admin only, D8–D10). Talks to our own /api/* with the Supabase access token as a
// Bearer header, and to the Supabase project for sign-in (CSP connect-src). Every Function checks the token
// and the role again; hiding screens here is only for convenience.
// Agent replies and menu text are rendered with textContent, never as HTML.
import { h, clear } from "/js/dom.js";
import { readSSE } from "/console/sse.js";
import { supabase, configured, accessToken, authMessage, urlError, consoleUrl, resetUrl } from "/console/auth.js";

const $ = (id) => document.getElementById(id);
const state = { me: null, agents: [], menu: null, history: {}, uploads: [], proposals: [], busy: false, entered: false };

async function api(path, { method = "GET", body, headers = {} } = {}, retried = false) {
  const token = await accessToken();
  if (!token) { showScreen("signin", "Please log in."); throw new Error("signed out"); }
  const res = await fetch(path, {
    method, credentials: "same-origin",
    headers: { Authorization: `Bearer ${token}`, ...(body && !(body instanceof Blob) ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body && !(body instanceof Blob) ? JSON.stringify(body) : body,
  });
  if (res.status === 401 && !retried) {
    // The token may have expired a moment ago: refresh once, then retry.
    const { error } = await supabase.auth.refreshSession();
    if (!error) return api(path, { method, body, headers }, true);
  }
  if (res.status === 401) { showScreen("signin", "Your session ended. Please log in again."); throw new Error("signed out"); }
  if (res.status === 403) {
    const code = await res.clone().json().then((j) => j.code).catch(() => null);
    if (code === "not_super_admin") { showNoAccess(); throw new Error("no access"); }
  }
  return res;
}
async function errorText(res) {
  if (res.status === 429) return "Too many requests. Wait a minute and try again.";
  try { return (await res.json()).error ?? `Error ${res.status}`; } catch { return `Error ${res.status}`; }
}

// ---------- sign-in screens ----------
const SCREENS = ["signin", "signup", "forgot", "noaccess", "notready"];
function showScreen(name, msg = "") {
  state.me = null; state.entered = false;
  $("app").hidden = true; $("signout").hidden = name !== "noaccess";
  if (name !== "noaccess") $("who").textContent = "";
  for (const s of SCREENS) $(s).hidden = s !== name;
  $("auth-msg").textContent = msg;
  for (const id of ["signin-msg", "signup-msg", "forgot-msg"]) $(id).textContent = "";
  $(`${name}-h`)?.setAttribute("tabindex", "-1");
  if (msg || name !== "signin") $(`${name}-h`)?.focus();
}
function showNoAccess(email = state.me?.email) {
  showScreen("noaccess");
  $("noaccess-email").textContent = email ?? "this account";
  $("who").textContent = email ?? "";
}
for (const b of document.querySelectorAll("[data-show]")) b.addEventListener("click", () => showScreen(b.dataset.show));

async function start() {
  if (!configured) return showScreen("notready");
  const err = urlError();
  const q = new URLSearchParams(location.search);
  // Sign-up confirmation link: /console/?token_hash=…&type=email (the template in docs/setup.md).
  if (q.get("token_hash") && q.get("type") === "email") {
    const { error } = await supabase.auth.verifyOtp({ token_hash: q.get("token_hash"), type: "email" });
    history.replaceState(null, "", location.pathname);
    if (error) return showScreen("signin", authMessage(error));
  }
  if (err) { history.replaceState(null, "", location.pathname); return showScreen("signin", err); }
  // A Google return (?code=…) is exchanged by supabase-js itself (detectSessionInUrl + PKCE).
  const { data } = await supabase.auth.getSession();
  if (q.has("code")) history.replaceState(null, "", location.pathname);
  if (!data.session) return showScreen("signin");
  await checkRole();
}

async function checkRole() {
  let res;
  try { res = await api("/api/me"); } catch { return; }
  if (!res.ok) return showScreen("signin", await errorText(res));
  state.me = await res.json();
  if (state.me.role !== "super_admin") return showNoAccess(state.me.email);
  await enter();
}

supabase?.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") showScreen("signin", "Logged out.");
});

$("signin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("signin-msg").textContent = "Checking…";
  const { error } = await supabase.auth.signInWithPassword({ email: $("si-email").value.trim(), password: $("si-pass").value });
  $("si-pass").value = "";
  if (error) { $("signin-msg").textContent = authMessage(error); return; }
  $("signin-msg").textContent = "";
  await checkRole();
});

$("google-btn").addEventListener("click", async () => {
  $("auth-msg").textContent = "Opening Google…";
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: consoleUrl() } });
  if (error) $("auth-msg").textContent = authMessage(error);
});

$("signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("signup-msg").textContent = "Creating your account…";
  const email = $("su-email").value.trim();
  const { error } = await supabase.auth.signUp({ email, password: $("su-pass").value, options: { emailRedirectTo: consoleUrl() } });
  $("su-pass").value = "";
  if (error) { $("signup-msg").textContent = authMessage(error); return; }
  // Same message whether or not the address already had an account (no account enumeration).
  $("signup-msg").textContent = `Check your email: we sent a link to ${email} to confirm your account.`;
});

$("forgot-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("forgot-msg").textContent = "Sending…";
  const { error } = await supabase.auth.resetPasswordForEmail($("fg-email").value.trim(), { redirectTo: resetUrl() });
  if (error && error.status >= 500) { $("forgot-msg").textContent = authMessage(error); return; }
  $("forgot-msg").textContent = "If that email has an account, a reset link is on its way. It works once.";
});

$("signout").addEventListener("click", async () => {
  await supabase.auth.signOut({ scope: "local" });
  showScreen("signin", "Logged out.");
});

async function enter() {
  if (state.entered) return;
  state.entered = true;
  for (const s of SCREENS) $(s).hidden = true;
  $("auth-msg").textContent = "";
  $("app").hidden = false; $("signout").hidden = false;
  $("who").textContent = `${state.me.email ?? "Signed in"} · Admin`;
  $("approve-note").textContent = "Approving commits the change to main, and Netlify redeploys the menu in a minute or two.";
  const [agentsRes, menuRes] = await Promise.all([api("/api/agents"), fetch("/data/menu.json")]);
  if (agentsRes.ok) state.agents = (await agentsRes.json()).agents;
  if (menuRes.ok) state.menu = await menuRes.json();
  renderAgents(); renderAgentSelects(); renderToday(); renderNutritionForm();
  loadProposals();
  $("main").focus();
}

// ---------- panels ----------
for (const b of document.querySelectorAll(".console-tabs [data-panel]")) {
  b.addEventListener("click", () => showPanel(b.dataset.panel));
}
function showPanel(name) {
  for (const b of document.querySelectorAll(".console-tabs [data-panel]")) {
    if (b.dataset.panel === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
  for (const p of document.querySelectorAll("[id^=panel-]")) p.hidden = p.id !== `panel-${name}`;
  if (name === "proposals") loadProposals();
  if (name === "today") loadToday();
  if (name === "tools") import("/js/owner-tools.js").then((m) => m.mountOwnerTools($("tools-root"), { mode: "live", api, onProposal: loadProposals })).catch(() => { $("tools-root").textContent = "The owner tools could not load. Reload the page."; });
}

// ---------- agents ----------
const agentLabel = (a) => `${a.displayName} — ${a.role}`;
function renderAgents() {
  clear($("agent-list")).append(...state.agents.map((a) => h("article", { class: "agent-card" },
    h("h3", {}, a.displayName, " ", h("span", { class: "fine" }, `(${a.name})`)),
    h("p", {}, a.role),
    h("dl", {},
      h("dt", {}, "Model"), h("dd", {}, a.model),
      h("dt", {}, "Voice"), h("dd", {}, a.personality.voice),
      h("dt", {}, "Working style"), h("dd", {}, a.personality.workingStyle)),
    h("button", { type: "button", class: "btn-secondary", onclick: () => { $("agent-select").value = a.name; onAgentChange(); showPanel("chat"); $("chat-input").focus(); } }, `Chat with ${a.displayName}`))));
}
function renderAgentSelects() {
  for (const id of ["agent-select", "job-agent"]) {
    const sel = clear($(id));
    for (const a of state.agents) sel.append(h("option", { value: a.name }, agentLabel(a)));
  }
  const preferred = state.agents.find((a) => a.name === "menu-data-nutrition") ?? state.agents[0];
  if (preferred) { $("agent-select").value = preferred.name; $("job-agent").value = preferred.name; }
  onAgentChange();
}
function currentAgent() { return state.agents.find((a) => a.name === $("agent-select").value); }
function onAgentChange() {
  const a = currentAgent();
  $("agent-blurb").textContent = a ? `${a.displayName}: ${a.personality.voice}. Model: ${a.model}.` : "";
  renderChat();
}
$("agent-select").addEventListener("change", onAgentChange);

// ---------- chat ----------
function renderChat() {
  const a = currentAgent();
  const log = clear($("chat-log"));
  for (const m of state.history[a?.name] ?? []) log.append(chatBubble(m));
}
function chatBubble(m) {
  const who = m.role === "user" ? "You" : currentAgent()?.displayName ?? "Agent";
  const el = h("div", { class: `bubble ${m.role}` }, h("p", { class: "bubble-who" }, who), h("p", { class: "bubble-text" }, m.text));
  if (m.error) el.append(h("p", { class: "msg error" }, m.error));
  for (const p of m.proposals ?? []) el.append(proposalCard(p));
  return el;
}

$("photo-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { $("photo-status").textContent = "Photos must be 2 MB or smaller."; return; }
  $("photo-status").textContent = "Uploading photo…";
  let width = 1200, height = 1200;
  try { const bmp = await createImageBitmap(file); width = bmp.width; height = bmp.height; bmp.close(); } catch { /* keep defaults */ }
  const res = await api("/api/agents/uploads", { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream", "X-Image-Width": String(width), "X-Image-Height": String(height) } });
  if (!res.ok) { $("photo-status").textContent = await errorText(res); return; }
  const { upload } = await res.json();
  state.uploads.push(upload.id);
  $("photo-status").textContent = `Photo attached (${Math.round(upload.bytes / 1024)} KB). It goes with your next message.`;
});

$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.busy) return;
  const a = currentAgent(), text = $("chat-input").value.trim();
  if (!a || !text) return;
  const hist = (state.history[a.name] ??= []);
  const previous = hist.map(({ role, text }) => ({ role, text }));
  hist.push({ role: "user", text });
  const reply = { role: "assistant", text: "", proposals: [] };
  hist.push(reply);
  $("chat-input").value = "";
  renderChat();
  const bubble = $("chat-log").lastElementChild, textEl = bubble.querySelector(".bubble-text");
  state.busy = true; $("send-btn").disabled = true; $("chat-status").textContent = `${a.displayName} is answering…`;
  const uploadIds = state.uploads.splice(0);
  $("photo-status").textContent = "";
  try {
    const res = await api("/api/agents/chat", { method: "POST", body: { agent: a.name, message: text, history: previous.slice(-20), uploadIds } });
    if (!res.ok) { reply.error = await errorText(res); renderChat(); return; }
    await readSSE(res, (event, data) => {
      if (event === "text") { reply.text += data.text; textEl.textContent = reply.text; }
      else if (event === "proposal") { reply.proposals.push(data); bubble.append(proposalCard(data)); loadProposals(); }
      else if (event === "error") { reply.error = data.message; bubble.append(h("p", { class: "msg error" }, data.message)); }
    });
  } catch (err) {
    if (err.message !== "signed out") { reply.error = "The connection dropped. Try again."; renderChat(); }
  } finally {
    state.busy = false; $("send-btn").disabled = false; $("chat-status").textContent = "";
    $("chat-log").lastElementChild?.scrollIntoView({ block: "end" });
  }
});

// ---------- proposals ----------
async function loadProposals() {
  const res = await api("/api/agents/proposals").catch(() => null);
  if (!res?.ok) return;
  state.proposals = (await res.json()).proposals;
  const pending = state.proposals.filter((p) => p.status === "pending" && !p.expired).length;
  $("pending-count").textContent = pending ? `(${pending})` : "";
  const list = clear($("proposal-list"));
  if (!state.proposals.length) list.append(h("p", { class: "fine" }, "No proposals in the last 24 hours."));
  for (const p of state.proposals) list.append(proposalCard(p));
}

function statusText(p) {
  if (p.status === "approved") return `Approved and committed (${p.commitSha?.slice(0, 7)}). The menu redeploys in a minute or two.`;
  if (p.status === "stale") return "The menu changed since this proposal. Ask the agent again.";
  if (p.expired) return "Expired (30 minutes). Ask the agent again.";
  return "Waiting for approval.";
}

function proposalCard(p) {
  const card = h("article", { class: `proposal status-${p.expired && p.status === "pending" ? "expired" : p.status}`, "data-proposal": p.id },
    h("h3", {}, p.summary),
    h("p", { class: "fine" }, `By ${p.agent} · menu version ${p.menuVersion} · ${new Date(p.created).toLocaleTimeString()}`),
    h("ul", { class: "item-diff", "aria-label": "Changes" }, (p.review?.items ?? []).map((l) => h("li", { class: `diff-${l.kind}` }, l.text))),
    h("p", { class: "valid" }, "✓ Passes the menu schema and checks"),
    p.review?.warnings?.length ? h("details", {}, h("summary", {}, `Validator notes (${p.review.warnings.length})`), h("ul", {}, p.review.warnings.map((w) => h("li", {}, w)))) : null,
    ...(p.review?.photos ?? []).map((ph) => photoPreview(ph)),
    h("details", { class: "raw" }, h("summary", {}, "Raw JSON diff"), h("pre", {}, p.review?.raw ?? "")),
    h("p", { class: "fine" }, `Files: ${p.files.join(", ")}`),
    h("p", { class: "status", role: "status" }, statusText(p)));
  if (p.status === "pending" && !p.expired && state.me?.role === "super_admin") card.append(approveForm(p, card));
  return card;
}

function photoPreview(ph) {
  const img = h("img", { class: "preview", alt: ph.alt?.en ?? "Uploaded photo", width: 240, height: 180 });
  api(`/api/agents/uploads/${ph.uploadId}`).then(async (r) => { if (r.ok) img.src = URL.createObjectURL(await r.blob()); }).catch(() => {});
  return h("figure", {}, img, h("figcaption", {}, `Alt (EN): ${ph.alt?.en ?? ""} · Alt (ES): ${ph.alt?.es ?? ""} → ${ph.path}`));
}

let formSeq = 0;
function approveForm(p, card) {
  formSeq++; // the same proposal can be shown in Chat and in Proposals
  const msg = h("p", { class: "msg", role: "alert" });
  const btn = h("button", { type: "submit", class: "btn-primary" }, "Approve and publish");
  return h("form", {
    class: "approve stack",
    onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true; msg.textContent = "Committing…";
      try {
        const res = await api("/api/agents/approve", { method: "POST", body: { id: p.id } });
        if (!res.ok) { msg.textContent = await errorText(res); btn.disabled = false; if (res.status === 409) loadProposals(); return; }
        const { proposal } = await res.json();
        card.replaceWith(proposalCard(proposal));
        loadProposals();
      } catch { msg.textContent = "The connection dropped. Check Proposals before trying again."; btn.disabled = false; }
    },
  }, h("p", { class: "fine" }, "This publishes the change to the live menu."), btn, msg);
}
$("refresh-proposals").addEventListener("click", loadProposals);

// ---------- sold out today ----------
async function loadToday() {
  const res = await fetch("/api/availability", { cache: "no-store" }).catch(() => null);
  const body = res?.ok ? await res.json() : {};
  state.live = body.items ?? {};
  state.special = body.special ?? null;
  renderToday();
}

// ---------- today's special ----------
const WEEKDAY = () => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(new Date()).toLowerCase().slice(0, 3);
function renderSpecial() {
  if (!state.menu) return;
  const name = (id) => state.menu.items.find((it) => it.id === id)?.name.en ?? id;
  const weekly = state.menu.dailySpecials?.[WEEKDAY()];
  $("special-current").textContent = state.special
    ? `Today: ${name(state.special.itemId)} (your pick).${weekly ? ` Weekly special: ${name(weekly.itemId)}.` : ""}`
    : weekly ? `Today: ${name(weekly.itemId)} (the weekly special).` : "No special today.";
  // Fill the list once, and only move the selection when the owner isn't in the middle of choosing.
  const sel = $("special-item");
  if (!sel.options.length) for (const it of state.menu.items) sel.append(h("option", { value: it.id }, it.name.en));
  if (!state.specialEditing) sel.value = state.special?.itemId ?? weekly?.itemId ?? sel.value;
}
for (const id of ["special-item", "special-note-en", "special-note-es"]) $(id).addEventListener("input", () => { state.specialEditing = true; });
async function saveSpecial(special) {
  $("special-msg").textContent = "Saving…";
  const res = await api("/api/availability", { method: "POST", body: { special } });
  if (!res.ok) { $("special-msg").textContent = await errorText(res); return; }
  const body = await res.json();
  state.live = body.items; state.special = body.special;
  $("special-msg").textContent = special ? "Today's special is set. Customers see it within about a minute." : "Back to the weekly special.";
  $("special-note-en").value = ""; $("special-note-es").value = "";
  state.specialEditing = false;
  renderToday();
}
$("special-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const en = $("special-note-en").value.trim(), es = $("special-note-es").value.trim();
  saveSpecial({ itemId: $("special-item").value, ...(en || es ? { note: { en: en || es, es: es || en } } : {}) });
});
$("special-clear").addEventListener("click", () => saveSpecial(null));

function renderToday() {
  if (!state.menu) return;
  renderSpecial();
  const list = clear($("today-list"));
  for (const it of state.menu.items) {
    const out = Boolean(state.live?.[it.id]?.soldOut);
    list.append(h("div", { class: "today-row" },
      h("span", {}, it.name.en, out ? h("span", { class: "fine" }, ` · marked by ${state.live[it.id].by}`) : null),
      h("button", {
        type: "button", class: "chip", "aria-pressed": String(out), "aria-label": `${it.name.en}: sold out today`,
        onclick: async () => {
          $("today-msg").textContent = "Saving…";
          const res = await api("/api/availability", { method: "POST", body: { itemId: it.id, soldOut: !out } });
          if (!res.ok) { $("today-msg").textContent = await errorText(res); return; }
          const body = await res.json();
          state.live = body.items; state.special = body.special;
          $("today-msg").textContent = `${it.name.en} is ${!out ? "sold out today" : "available again"}.`;
          renderToday();
        },
      }, "Sold out today")));
  }
}

// ---------- nutrition ----------
function renderNutritionForm() {
  if (!state.menu) return;
  const sel = clear($("n-item"));
  for (const it of state.menu.items) sel.append(h("option", { value: it.id }, it.name.en));
  sel.onchange = renderSizes;
  renderSizes();
}
function ingredientRow(sizeId, i) {
  return h("div", { class: "row ingredient" },
    h("label", { for: `n-${sizeId}-${i}-id` }, `FDC id`), h("input", { id: `n-${sizeId}-${i}-id`, inputmode: "numeric", class: "fdc-id", placeholder: "171890" }),
    h("label", { for: `n-${sizeId}-${i}-g` }, "grams"), h("input", { id: `n-${sizeId}-${i}-g`, inputmode: "decimal", class: "grams", placeholder: "44" }));
}
function renderSizes() {
  const it = state.menu.items.find((x) => x.id === $("n-item").value);
  const box = clear($("n-sizes"));
  for (const s of it?.sizes ?? []) {
    const rows = h("div", { class: "stack", "data-size": s.id }, ingredientRow(s.id, 0), ingredientRow(s.id, 1));
    box.append(h("fieldset", { class: "choice" }, h("legend", {}, `Size ${s.label.en}`), rows,
      h("button", { type: "button", class: "btn-secondary", onclick: () => rows.append(ingredientRow(s.id, rows.children.length)) }, "Add ingredient")));
  }
}
$("nutrition-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const sizes = [...document.querySelectorAll("#n-sizes [data-size]")].map((box) => ({
    sizeId: box.dataset.size,
    ingredients: [...box.querySelectorAll(".ingredient")].map((r) => ({ fdcId: Number(r.querySelector(".fdc-id").value), grams: Number(r.querySelector(".grams").value) }))
      .filter((x) => x.fdcId && x.grams),
  })).filter((s) => s.ingredients.length);
  if (!sizes.length) { $("n-msg").textContent = "Add at least one ingredient with an FDC id and grams."; return; }
  $("n-msg").textContent = "Looking up FoodData Central…";
  const res = await api("/api/nutrition/estimate", { method: "POST", body: { itemId: $("n-item").value, includeCaffeine: $("n-caffeine").checked, sizes } });
  if (!res.ok) { $("n-msg").textContent = await errorText(res); return; }
  const r = await res.json();
  $("n-msg").textContent = "Estimate ready. It is a proposal: approve it in Proposals before customers see it.";
  clear($("n-result")).append(
    h("table", { class: "estimate" }, h("thead", {}, h("tr", {}, ...["Size", "Exact kcal", "Calories (FDA-rounded)", "Sugar g"].map((x) => h("th", { scope: "col" }, x)))),
      h("tbody", {}, r.estimate.map((s) => h("tr", {}, h("td", {}, s.sizeId), h("td", {}, String(s.kcalExact)), h("td", {}, String(s.calories)), h("td", {}, String(s.sugarG)))))),
    h("p", { class: "fine" }, `Foods: ${r.foods.map((f) => `${f.fdcId} ${f.description}`).join("; ")}. Source: USDA FoodData Central.`),
    proposalCard(r.proposal));
  loadProposals();
});

// ---------- jobs ----------
$("job-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const task = $("job-task").value.trim(), agent = $("job-agent").value;
  if (!task) return;
  const id = crypto.randomUUID();
  const row = h("article", { class: "job" }, h("h3", {}, task.slice(0, 80)), h("p", { class: "status", role: "status" }, "Starting…"));
  $("job-list").prepend(row);
  $("job-task").value = "";
  const res = await api("/api/agents/jobs", { method: "POST", body: { id, agent, task } }).catch(() => null);
  if (!res || (res.status !== 202 && !res.ok)) { row.querySelector(".status").textContent = res ? await errorText(res) : "Couldn't start the job."; return; }
  pollJob(id, row, Date.now());
});
async function pollJob(id, row, started) {
  const res = await api(`/api/agents/jobs/${id}`).catch(() => null);
  const job = res?.ok ? await res.json() : null;
  const status = row.querySelector(".status");
  if (job) status.textContent = `${job.status}: ${job.progress ?? ""}`;
  if (job?.status === "queued" && Date.now() - started > 60_000) { status.textContent = "The job didn't start. Log in again and retry."; return; }
  if (job?.status === "done" || job?.status === "error" || job?.status === "unauthorized") {
    if (job.error) row.append(h("p", { class: "msg error" }, job.error));
    if (job.result?.text) row.append(h("p", { class: "bubble-text" }, job.result.text));
    if (job.proposals?.length) { row.append(h("p", {}, `${job.proposals.length} proposal(s) are waiting in Proposals.`)); loadProposals(); }
    return;
  }
  setTimeout(() => pollJob(id, row, started), 3000);
}

start();
