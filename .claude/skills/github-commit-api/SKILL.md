---
name: github-commit-api
description: "Use the fine-grained GitHub token (this repo only, Contents read/write) to read files and make one atomic commit on main with the git trees, commits and refs endpoints, failing safely if main moved. Use for the Agent Console Approve step and any server-side GitHub call."
---

# GitHub commit API

Decisions: **D1** Approve commits straight to `main`. **D3** fine-grained PAT. Check docs.github.com (REST contents, git trees/commits/refs) when changing this.

## Token

Fine-grained PAT. Resource owner Holly, **only** `MiamiCoffeeApp`, **Contents: read and write** (Metadata read is automatic), **no Workflows**, 90-day expiry. Stored as `GITHUB_TOKEN` in Netlify, Production context only.

## Read (for diffs and baseSha)

- `GET /repos/{o}/{r}/git/ref/heads/main` → `object.sha` = `baseSha`.
- `GET /repos/{o}/{r}/contents/{path}?ref={baseSha}` → base64 `content` (404 = new file).

## Atomic commit on Approve

1. `GET ref heads/main`. If `sha !== proposal.baseSha` → **409**, no writes.
2. `GET /git/commits/{baseSha}` → `tree.sha`.
3. `POST /git/trees` `{ base_tree, tree: [{ path, mode: "100644", type: "blob", content }] }`.
4. `POST /git/commits` `{ message, tree, parents: [baseSha] }`.
5. `PATCH /git/refs/heads/main` `{ sha, force: false }`. Treat a 409 **or** 422 as "main moved" → 409 to the client.

Commit message trailers: `Proposed-by-agent: <id>`, `Approved-by: owner via Agent Console`, `Proposal-id: <id>`.

## Rules

- Headers: `Authorization: Bearer $GITHUB_TOKEN`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10` (without the header GitHub uses `2022-11-28`).
- Never force-push. Never write outside the allowlist (checked again here).
- `PUT /contents/{path}` (one commit per file, needs the blob `sha`) is fine only for single-file tools, never in parallel.
