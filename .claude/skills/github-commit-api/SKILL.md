---
name: github-commit-api
description: "Use the fine-grained GitHub token (this repo only, Contents read/write) to read data/menu.json at main and make one atomic commit for an approved proposal (menu JSON plus optional menu photos as base64 blobs) with the git blobs, trees, commits and refs endpoints, failing safely with 409 if main moved. Use for the Agent Console Approve step and any server-side GitHub call."
---

# GitHub commit API

Decisions: **D1** Approve commits straight to `main`. **D3** fine-grained PAT. Check docs.github.com (contents, git blobs/trees/commits/refs) when changing this.

## Token

Owner-created, **only** this repo, **Contents: read and write** (Metadata read is automatic), **no Workflows**, 90-day expiry. `GITHUB_TOKEN` in Netlify, **Production only**.

## Read (proposal time)

- `GET /repos/{o}/{r}/git/ref/heads/main` → `object.sha` = `baseSha`.
- `GET /repos/{o}/{r}/contents/data/menu.json?ref={baseSha}` → base64 `content`.

## Atomic commit (Approve)

1. `GET ref heads/main`. If `sha !== proposal.baseSha` → **409**, no writes.
2. `GET /git/commits/{baseSha}` → `tree.sha`.
3. Photos: `POST /git/blobs` `{ content: <base64>, encoding: "base64" }` → blob sha (≤ 2 MB each).
4. `POST /git/trees` `{ base_tree, tree: [{ path: "data/menu.json", mode: "100644", type: "blob", content }, { path: "public/images/menu/<id>.webp", mode: "100644", type: "blob", sha }] }`.
5. `POST /git/commits` `{ message, tree, parents: [baseSha] }`.
6. `PATCH /git/refs/heads/main` `{ sha, force: false }`. Treat 409 **or** 422 as "main moved" → 409 to the client.

Message: `menu: add oat milk lavender latte ($5.75, 210 Cal)` + trailers `Proposed-by-agent:`, `Requested-by:`, `Approved-by: owner via Agent Console`, `Proposal-id:`.

## Rules

- Headers: `Authorization: Bearer …`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version` (check the current version on docs.github.com).
- Never force-push. Re-check the allowlist here (`data/menu.json`, `public/images/menu/<id>.(jpg|jpeg|png|webp|avif)` only).
