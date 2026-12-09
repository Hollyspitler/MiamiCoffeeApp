# GitHub REST: read file contents and commit to main

Sources (checked 2026-12-09):
- Repository contents: https://docs.github.com/en/rest/repos/contents
- Git commits: https://docs.github.com/en/rest/git/commits
- Git references: https://docs.github.com/en/rest/git/refs
- Git trees: https://docs.github.com/en/rest/git/trees
- API versions: https://docs.github.com/en/rest/about-the-rest-api/api-versions

Decisions: **D1** Approve commits straight to `main`. **D3** fine-grained PAT, this repo only, Contents read/write.

## Headers on every call

```
Authorization: Bearer <GITHUB_TOKEN>
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2026-03-10
```

Supported versions: `2026-03-10` (latest) and `2022-11-28` (supported until 2028-03-10). **Without the header GitHub uses `2022-11-28`**, so always send it.

## Get file contents

`GET /repos/{owner}/{repo}/contents/{path}?ref=<sha|branch>`

- `ref` defaults to the default branch. For proposals, always pass `baseSha`.
- File response: `type`, `encoding: "base64"`, `size`, `name`, `path`, `content`, `sha` (the **blob** SHA).
- Size: up to 1 MB fully supported. 1–100 MB needs the raw media type (`application/vnd.github.raw+json`). Over 100 MB isn't supported. Our allowlisted files are tiny.
- 404 = the file doesn't exist yet (a new file in the proposal).
- Permission: Contents **read**.

## Create or update ONE file

`PUT /repos/{owner}/{repo}/contents/{path}` with `message` (required), `content` (Base64, required), `sha` (blob SHA, **required when updating**), optional `branch`, `committer`/`author` (`name` and `email` both required inside, otherwise 422).

- Status: 200 updated, 201 created, 404, **409 conflict**, 422.
- GitHub warns that running this in parallel with Delete a file causes conflicts, so call them one after another.
- Permission: Contents **write**, plus Workflows write for `.github/workflows` files (we never grant that).
- Each PUT is its own commit, so a 3-file proposal would become 3 commits and 3 deploys. Use it only for single-file tools.

## Atomic multi-file commit (what Approve uses)

1. **Get ref:** `GET /repos/{o}/{r}/git/ref/heads/main` → `object.sha` (404 if missing). Compare it with the proposal's `baseSha`. If they differ, stop with **409** and make no writes.
2. **Get commit:** `GET /repos/{o}/{r}/git/commits/{baseSha}` → `tree.sha`.
3. **Create tree:** `POST /repos/{o}/{r}/git/trees`
   ```json
   { "base_tree": "<tree.sha>",
     "tree": [ { "path": "data/menu.json", "mode": "100644", "type": "blob", "content": "...utf-8 text..." },
               { "path": "public/images/menu/lavender-latte.jpg", "mode": "100644", "type": "blob", "sha": "<blob sha from POST /git/blobs, base64>" } ] }
   ```
   - Entries overwrite the base tree's entries with the same path. **Without `base_tree`, every other file would be deleted.**
   - Use `content` **or** `sha`, never both. `"sha": null` deletes a file.
   - Modes: `100644` file, `100755` executable, `040000` subdirectory, `160000` submodule, `120000` symlink. We only use `100644`.
   - Returns 201 with the new tree `sha`.
4. **Create commit:** `POST /repos/{o}/{r}/git/commits` `{ "message": "...", "tree": "<new tree sha>", "parents": ["<baseSha>"] }` → 201 with `sha`. Leaving out `parents` would create a root commit.
5. **Update ref:** `PATCH /repos/{o}/{r}/git/refs/heads/main` `{ "sha": "<new commit sha>", "force": false }`. With `force: false` the update must be a fast-forward. The docs list 409 (conflict) and 422 (validation failed) as error codes without saying which a non-fast-forward gives, so **treat both as "main moved"**.

All of steps 1–5 need only **Contents** (read for 1–2, write for 3–5), which matches D3.

A tree alone changes nothing. Only the ref update in step 5 moves `main`, so failures in steps 3–4 leave the repo untouched. Netlify deploys after step 5.

See `examples/02-approve-commit.mjs`.
