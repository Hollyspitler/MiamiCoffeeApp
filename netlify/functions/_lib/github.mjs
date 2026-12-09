// GitHub REST calls with the fine-grained token (this repo only, Contents read/write). The token
// never leaves the server. fetch is injectable for tests and the local dev server.
import { HttpError, requireEnv } from "./http.mjs";

let fetchImpl = (...a) => fetch(...a);
export const setGitHubFetch = (f) => { fetchImpl = f; };

const API = "https://api.github.com";
const BRANCH = "main";

async function gh(method, path, body, accept = "application/vnd.github+json") {
  const { GITHUB_TOKEN, GITHUB_REPO } = requireEnv("GITHUB_TOKEN", "GITHUB_REPO");
  if (!/^[\w.-]+\/[\w.-]+$/.test(GITHUB_REPO)) throw new HttpError(503, "GITHUB_REPO must look like owner/repo");
  const res = await fetchImpl(`${API}/repos/${GITHUB_REPO}${path}`, {
    method,
    headers: {
      Accept: accept, Authorization: `Bearer ${GITHUB_TOKEN}`, "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "miamicoffeeapp-agent-console", ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function ok(res, what) {
  if (res.ok) return res;
  console.error(`[github] ${what} failed status=${res.status}`);
  if (res.status === 401 || res.status === 403) throw new HttpError(502, "GitHub refused the token. Check GITHUB_TOKEN (Contents: read and write, this repo only, not expired).");
  throw new HttpError(502, `GitHub ${what} failed (${res.status}).`);
}

export async function headSha() {
  const res = await ok(await gh("GET", `/git/ref/heads/${BRANCH}`), "read main");
  return (await res.json()).object.sha;
}

export async function readFileAt(path, sha) {
  const res = await ok(await gh("GET", `/contents/${path}?ref=${sha}`, null, "application/vnd.github.raw+json"), `read ${path}`);
  return res.text();
}

// The current menu on main: { sha, text, menu }.
export async function currentMenu() {
  const sha = await headSha();
  const text = await readFileAt("data/menu.json", sha);
  return { sha, text, menu: JSON.parse(text) };
}

// files: [{ path, content } | { path, base64 }]. Blobs → tree (base_tree) → commit (parent baseSha)
// → move main with force: false. Returns { commitSha } or throws { status: 409 } if main moved.
export async function commitFiles({ baseSha, files, message }) {
  const tree = [];
  for (const f of files) {
    const body = f.base64 != null ? { content: f.base64, encoding: "base64" } : { content: f.content, encoding: "utf-8" };
    const res = await ok(await gh("POST", "/git/blobs", body), "create blob");
    tree.push({ path: f.path, mode: "100644", type: "blob", sha: (await res.json()).sha });
  }
  const baseCommit = await (await ok(await gh("GET", `/git/commits/${baseSha}`), "read base commit")).json();
  const newTree = await (await ok(await gh("POST", "/git/trees", { base_tree: baseCommit.tree.sha, tree }), "create tree")).json();
  const commit = await (await ok(await gh("POST", "/git/commits", { message, tree: newTree.sha, parents: [baseSha] }), "create commit")).json();
  const move = await gh("PATCH", `/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: false });
  if (move.status === 422 || move.status === 409) throw new HttpError(409, "The menu changed since this proposal. Ask the agent again.");
  await ok(move, "update main");
  return { commitSha: commit.sha };
}
