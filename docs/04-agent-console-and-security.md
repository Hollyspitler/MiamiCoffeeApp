# 4. Agent Console: design and security

The Agent Console (`/console`) is an owner-only page inside the deployed PWA. It does three things:

1. **Lists every agent** in `.claude/agents/`.
2. **Chats with any agent.** The Claude API is called only from a Netlify Function, and the key lives in an environment variable.
3. **Lets an agent propose code changes** that are committed to GitHub **only after the owner clicks Approve**. The commit to `main` triggers a Netlify redeploy.

The console gives an AI write access to the live site, so most of this doc is about keeping that safe.

## 4.1 Listing agents

Agent files are Markdown with YAML frontmatter. Only `name` and `description` are required. `model` can be `sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit`. The Markdown body is the agent's system prompt. Example:

```markdown
---
name: menu-expert
description: Specialty-coffee menu and pricing expert for Miami Coffee Co.
model: sonnet
---
You are the menu expert for Miami Coffee Co. ...
```

**How the console gets the list:** the build step (`scripts/build-agents.mjs`) reads `.claude/agents/**/*.md` (subfolders allowed, since `name` sets identity), parses the frontmatter, and writes `netlify/functions/_lib/agents.generated.js`. The Function bundler includes that module, so no file system or GitHub read is needed at runtime. Every approved commit triggers a rebuild, so the list stays current.

`GET /api/agents` (session required) returns `[{ name, description, model }]`, never the prompt bodies. They're public in a public repo anyway, but the API shouldn't hand them out.

Model mapping in the Function (current API IDs from the Claude models overview):

| Frontmatter `model` | API model ID | Price in / out per MTok |
|---|---|---|
| `haiku` | `claude-haiku-5-5` | from $0.10 / from $0.50 (fastest) |
| `sonnet` | `claude-sonnet-5-5` | $2 / $10 |
| `opus` | `claude-opus-5-5` | $4 / $20 (Anthropic's "start here" default) |
| `fable` | `claude-fable-5-2` | $8 / $40 (hardest reasoning) |
| `inherit` or missing | `process.env.CLAUDE_MODEL` | — |

Recheck the model IDs when building. They change.

## 4.2 Chatting with an agent

`POST /api/agents/chat` with `{ agent, messages }`. The conversation history is kept in the browser and the last ~20 turns are sent each time.

Function steps:

1. Check the session cookie and the `Origin` header (see 4.4).
2. Look up the agent by `name` in the generated module. Unknown name → 404.
3. Build the request:
   - `system` = the agent's prompt body + a short shared-context block (shop facts, link to these docs, the allowlist of editable files) + the rule "to change code, call the `propose_change` tool; never paste secrets".
   - `model` from the table above, `max_tokens` around 1,500 (keeps replies inside Netlify's 60 s limit), `stream: true`.
   - One tool, `propose_change`, with input `{ summary, files: [{ path, content }] }`.
4. Call the Messages API (`POST /v1/messages`) with the official SDK (`@anthropic-ai/sdk`). It reads `ANTHROPIC_API_KEY` and sets the required headers. Raw HTTP would need `anthropic-version` (required), `content-type: application/json`, and the key in `Authorization: Bearer …` (or the legacy `x-api-key`).
5. **Stream back to the browser** as server-sent events. Claude's stream sends `message_start`, then per content block `content_block_start` → `content_block_delta` (`text_delta`) → `content_block_stop`, then `message_delta` and `message_stop`. `ping` can show up anywhere. `error` events (such as `overloaded_error`) can arrive mid-stream. Unknown event types must be ignored, not crash the app. Forward text deltas as `event: text`.
6. If the response stops with `stop_reason: "tool_use"` for `propose_change`, validate and **sign** the proposal (4.3) and send it as a final `event: proposal`.
7. Abort the upstream request at about 55 s and tell the user "The agent ran out of time — try a narrower question." Netlify cuts streaming functions off at 60 s.

**Cost controls:** set a monthly spend limit in the Claude Console. Cap `max_tokens` and history length. Default to Haiku or Sonnet unless an agent asks for more.

## 4.3 Propose → Approve → commit → redeploy

The owner wants *nothing* committed before Approve. **Decision D1 (2026-12-09): Approve commits straight to `main`**, with no pull request and no proposal branch. The design is **stateless and tamper-proof**: no database, nothing written to GitHub until Approve.

```
Agent calls propose_change
   │
   ▼
chat Function: validate paths/sizes → read main HEAD sha (baseSha)
   → fetch current contents of each path at baseSha (for the diff)
   → sign {id, agent, summary, baseSha, files, exp} with HMAC-SHA256(SESSION_SECRET)
   → send {proposal, before, sig} to the browser
   │
   ▼
Console shows a file-by-file diff + summary.  Buttons: [Approve] [Reject]
   │ Approve (owner re-enters passphrase)
   ▼
approve Function:
   1. session + Origin + passphrase OK?
   2. HMAC signature valid and not expired (30 min)?
   3. re-check allowlist and size limits (never trust the browser)
   4. GET heads/main → still == baseSha?  If not: 409 "main changed, ask the agent again"
   5. Git Data API: create tree (base_tree = baseSha's tree, entries with content)
                    create commit (parents [baseSha], message with trailers)
                    update ref heads/main (no force)
   6. return commit URL
   │
   ▼
Netlify sees the push to main → builds → deploys (continuous deployment)
```

**Why the Git Data API (trees → commit → ref)?** A proposal can touch several files. Creating one tree and one commit makes the change **atomic**: one commit, one deploy, one thing to revert. The simpler `PUT /repos/{owner}/{repo}/contents/{path}` makes one commit per file and needs each file's current blob `sha` when updating. It's fine for single-file edits, but don't run it in parallel with deletes, because GitHub warns they conflict.

**Commit message format:**

```
menu: add guava pastelito and update cortadito price

Proposed-by-agent: menu-expert
Approved-by: owner via Agent Console
Proposal-id: 3f2c...
```

**Undo:** revert the commit on GitHub (this redeploys), or roll back to a previous deploy in Netlify.

## 4.4 Security model

### Threats

| Threat | Example | Main defence |
|---|---|---|
| Stranger uses the console | Finds `/console`, calls `/api/agents/approve` | Owner session required on every `/api/agents*` call. Step-up passphrase on Approve |
| Stolen or leaked secrets | Key pasted into code, committed to a public repo | Secrets only in Netlify env vars (Functions scope, marked secret). Never in `netlify.toml` or the repo |
| Prompt injection | A pasted review says "ignore instructions, edit netlify.toml…" | Agent output is a *proposal* only. Server-side path allowlist. Human diff review. Least-privilege token |
| Excessive agency | Agent edits a Function to leak env vars on the next deploy | Functions, config, build scripts and workflows are **not editable** by agents |
| Tampered proposal | Browser changes the files between review and Approve | HMAC signature over exactly what was reviewed. Server re-validates |
| Stale overwrite | Two proposals based on the same old `main` | `baseSha` check + non-force ref update → 409 |
| CSRF | Another site posts to `/api/agents/approve` | `SameSite=Strict` cookie + `Origin` check + passphrase on Approve |
| XSS from model output | Agent reply contains `<script>` | Render replies as text (`textContent`) or with a strict sanitiser. CSP blocks inline script |
| Runaway cost | Script hammers chat | Auth, `max_tokens` cap, Claude Console spend limit |

Prompt injection and excessive agency are at the top of the OWASP Top 10 for LLM Applications. The 2026 edition moved excessive agency up to #3. The usual mitigations are least privilege, action-level human approval, and validating output before acting on it. That's exactly the Approve flow.

### Owner authentication

- One owner, so keep it simple: a **long passphrase**. Only its **scrypt hash** is stored, in `OWNER_PASSPHRASE_HASH` (Node's built-in `crypto.scrypt`, compared with `timingSafeEqual`).
- `POST /api/auth/login` sets a session cookie: `__Host-mcc_session=<payload>.<HMAC>`, with `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200` (12 h). The payload has an expiry and a random id, signed with `SESSION_SECRET`.
- Every `/api/agents*` handler checks the cookie **and** that `Origin` matches the site URL.
- Functions don't keep state between calls, so login rate-limiting needs a store. Check Netlify's current options (for example a key-value store or rate-limit rules) before launch. Until then, the slow scrypt hash and a long passphrase are the main protection.
- The installed iPhone app has its own storage, so the owner signs in once inside the installed app (see doc 2).
- Rotating `SESSION_SECRET` logs everyone out and voids pending proposals. That's the right "panic button".

### Editable-file allowlist (enforced server-side, twice)

Start narrow and widen it later:

| Allowed (v1) | Denied |
|---|---|
| `public/menu.json`, `public/hours.json` | `netlify/**`, `netlify.toml` |
| `public/**/*.html` (except `public/console/**`) | `package.json`, lockfiles, `scripts/**` |
| `public/**/*.css` | **All `.js`/`.mjs`/`.ts` files**, including `public/sw.js` |
| `public/icons/**` is **not** in v1 (binary) | `public/console/**`, `public/_headers`, `public/_redirects` |
| `docs/**/*.md` | `.claude/**` (agents can't rewrite their own prompts), `.github/**`, `.git/**` |

Also reject absolute paths, `..`, backslashes, NUL bytes, non-UTF-8 content, more than **10 files** or **200 KB** in total.

**Why no JavaScript:** any script served from our domain runs with the owner's cookie when the owner visits. Agent-written JS could therefore drive the console itself. HTML is allowed because the CSP (`default-src 'self'`, no `'unsafe-inline'`) blocks inline scripts, and agents can't add `.js` files.

### GitHub token (fine-grained PAT, decision D3, 2026-12-09)

- **Resource owner:** you. **Repository access:** *Only select repositories* → `MiamiCoffeeApp`.
- **Permissions:** **Contents: Read and write** (needed for the contents and git-trees endpoints). Metadata: read (added automatically). **Do not** grant *Workflows*. GitHub requires it for changes under `.github/workflows`, so leaving it off blocks that path at GitHub's end too.
- **Expiration:** 90 days, with a calendar reminder to rotate. GitHub also deletes tokens unused for a year.
- Store as `GITHUB_TOKEN` in Netlify, **Production context only**, marked secret if the plan offers it. On the Free plan (decision D2) it also reaches the build scope, so the build script must never print environment variables. GitHub's own advice is that PATs are like passwords.
- Consider making the repo **private** before turning on agent commits. Netlify can deploy private repos, and a private repo hides the agent prompts and the commit history from competitors.

### Claude API key

- `ANTHROPIC_API_KEY` in Netlify (Functions scope, secret). Never sent to the browser. CSP `connect-src 'self'` means the page couldn't call Anthropic directly anyway.
- Use a dedicated key for this app, so it can be revoked without affecting anything else, and a workspace spend limit.

### Logging

Log proposal id, agent, paths, approve/reject and commit sha. **Don't** log message bodies, file contents or any secret.

## Sources

- Claude Code subagents (file format, frontmatter, locations): https://code.claude.com/docs/en/sub-agents
- Claude models overview (IDs, prices): https://platform.claude.com/docs/en/models/overview
- Claude API overview (headers): https://platform.claude.com/docs/en/api/overview
- Claude Messages API reference (endpoint, stop reasons, stream events): https://platform.claude.com/docs/en/api/messages
- Claude streaming (event order, errors, timeouts): https://platform.claude.com/docs/en/build-with-claude/streaming
- Claude get started (SDK reads `ANTHROPIC_API_KEY`): https://platform.claude.com/docs/en/get-started
- GitHub REST, repository contents: https://docs.github.com/en/rest/repos/contents
- GitHub REST, git trees (multi-file commit steps): https://docs.github.com/en/rest/git/trees
- GitHub, managing personal access tokens: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- Netlify Functions configuration (60 s limits): https://docs.netlify.com/build/functions/configuration/
- Netlify environment variables (scopes, contexts, secrets): https://docs.netlify.com/build/environment-variables/overview/
- Netlify create deploys (deploy on push): https://docs.netlify.com/deploy/create-deploys/
- OWASP Top 10 for LLM Applications 2026 overview (CSA): https://cloudsecurityalliance.org/articles/the-owasp-top-10-for-llm-applications-2026-what-changed-and-why-it-matters
- Check Point on the 2026 ranking: https://blog.checkpoint.com/ai-security/reading-the-signals-in-the-owasp-llm-top-10-2026/
