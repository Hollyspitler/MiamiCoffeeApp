// Example 2: the Approve step: one atomic commit on main via git refs/commits/trees,
// refusing if main moved. A tiny fake GitHub (in memory) stands in for api.github.com.
// Run: node knowledge/agent-console-engineer/examples/02-approve-commit.mjs
// Facts: docs/github-contents-and-commits.md
import assert from "node:assert/strict";

const API = "https://api.github.com";
const HEADERS = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2026-03-10",
});

export async function commitProposal({ fetchImpl, token, owner, repo, proposal }) {
  const gh = async (method, path, body) => {
    const res = await fetchImpl(`${API}/repos/${owner}/${repo}${path}`, {
      method, headers: { ...HEADERS(token), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json };
  };
  const ref = await gh("GET", "/git/ref/heads/main");
  if (ref.json.object.sha !== proposal.baseSha) return { status: 409, error: "main changed since the proposal" };
  const base = await gh("GET", `/git/commits/${proposal.baseSha}`);
  const tree = await gh("POST", "/git/trees", {
    base_tree: base.json.tree.sha, // without this every other file would be deleted
    tree: proposal.files.map((f) => ({ path: f.path, mode: "100644", type: "blob", content: f.content })),
  });
  const commit = await gh("POST", "/git/commits", {
    message: `${proposal.summary}\n\nProposed-by-agent: ${proposal.agent}\nRequested-by: ${proposal.requestedBy}\nApproved-by: super_admin (aal2) via Agent Console\nProposal-id: ${proposal.id}`,
    tree: tree.json.sha, parents: [proposal.baseSha],
  });
  const upd = await gh("PATCH", "/git/refs/heads/main", { sha: commit.json.sha, force: false });
  if (upd.status === 409 || upd.status === 422) return { status: 409, error: "main changed during commit" };
  return { status: 200, sha: commit.json.sha };
}

// ---- in-memory fake of the 5 endpoints -------------------------------------
function fakeGitHub() {
  let n = 0; const id = (p) => `${p}${++n}`.padEnd(40, "0");
  const state = { main: "c0".padEnd(40, "0"), commits: { ["c0".padEnd(40, "0")]: { tree: "t0".padEnd(40, "0"), parents: [] } }, trees: {}, calls: [] };
  const fetchImpl = async (url, { method, headers, body }) => {
    assert.equal(headers["X-GitHub-Api-Version"], "2026-03-10");
    const path = url.split("/repos/o/r")[1]; const b = body && JSON.parse(body);
    state.calls.push(`${method} ${path}`);
    const ok = (s, j) => new Response(JSON.stringify(j), { status: s });
    if (method === "GET" && path === "/git/ref/heads/main") return ok(200, { object: { sha: state.main } });
    if (method === "GET" && path.startsWith("/git/commits/")) return ok(200, { tree: { sha: state.commits[path.split("/").pop()].tree } });
    if (method === "POST" && path === "/git/trees") { assert.ok(b.base_tree); const s = id("t"); state.trees[s] = b.tree; return ok(201, { sha: s }); }
    if (method === "POST" && path === "/git/commits") { const s = id("c"); state.commits[s] = { tree: b.tree, parents: b.parents, message: b.message }; return ok(201, { sha: s }); }
    if (method === "PATCH" && path === "/git/refs/heads/main") {
      if (!state.commits[b.sha].parents.includes(state.main) && !b.force) return ok(422, { message: "Update is not a fast forward" });
      state.main = b.sha; return ok(200, { object: { sha: b.sha } });
    }
    return ok(404, {});
  };
  return { state, fetchImpl };
}

const gh = fakeGitHub();
const proposal = { id: "p1", agent: "menu-data-nutrition", requestedBy: "00000000-0000-4000-8000-000000000001" /* Supabase user id (sub), never a name or email */, summary: "menu: add oat milk lavender latte",
  baseSha: gh.state.main, files: [{ path: "data/menu.json", content: '{"menuVersion":"2026-12-09.2"}\n' }] };

const r1 = await commitProposal({ fetchImpl: gh.fetchImpl, token: "test", owner: "o", repo: "r", proposal });
assert.equal(r1.status, 200);
assert.equal(gh.state.main, r1.sha);
assert.match(gh.state.commits[r1.sha].message, /Approved-by: super_admin \(aal2\) via Agent Console/);
assert.deepEqual(gh.state.calls, ["GET /git/ref/heads/main", `GET /git/commits/${proposal.baseSha}`,
  "POST /git/trees", "POST /git/commits", "PATCH /git/refs/heads/main"]);

// Same (now stale) proposal again → 409, and no writes at all.
gh.state.calls.length = 0;
const r2 = await commitProposal({ fetchImpl: gh.fetchImpl, token: "test", owner: "o", repo: "r", proposal });
assert.equal(r2.status, 409);
assert.deepEqual(gh.state.calls, ["GET /git/ref/heads/main"]);
console.log("OK: one atomic commit moved main; a stale proposal got 409 with zero writes");
