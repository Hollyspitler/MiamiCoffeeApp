# Setup: putting the menu app and Agent Console live on Netlify

This page is for the owner. You do this once. After that, the customer menu works offline on phones, and staff can use the Agent Console at `/console/`.

**The repo is public.** Never put a key, token, password, passphrase or hash in a file, a commit, an issue or a chat. These values go **only** into Netlify environment variables, and only the Functions read them.

## 1. Connect the repo to Netlify

1. Netlify → **Add new project → Import an existing project** → GitHub → this repo, branch `main`.
2. Netlify reads `netlify.toml`: build command `npm run build`, publish folder `public`, Functions in `netlify/functions`, Node 22. Don't change these in the UI.
3. Production deploys from `main`. Every push to `main`, including an owner Approve in the console, redeploys the live menu.

The customer menu works with no environment variables. The console and its Functions need the ones below. Until they are set, the console answers with a 503 that names only the missing variable.

## 2. Make the two sign-in secrets

On your own computer, in a clone of this repo:

```bash
npm install
```

```bash
npm run hash
```

It asks for a secret twice without showing it (at least 12 characters) and prints a hash that starts with `scrypt$`. Run it twice:

- **Staff password:** shared by the team for chatting with agents and marking items sold out.
- **Owner passphrase:** yours only. Approving a menu change asks for it again. Use a different, longer phrase, for example four or five random words.

Copy each hash into Netlify (step 3). Keep the password and passphrase themselves in a password manager, not in the repo.

## 3. Environment variables (Netlify → Project configuration → Environment variables)

Set each one as a **secret** where Netlify offers it, with the scope **Functions** and the context **Production** (D1: the console works on production only).

| Variable | What to put in it | Where it comes from |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API key | Claude Console → API keys. Also set a **monthly spend limit** there (for example $20 to start) |
| `GITHUB_TOKEN` | Fine-grained personal access token (D3) | GitHub → Settings → Developer settings → Fine-grained tokens. **Repository access: only this repo. Permissions: Contents read and write.** Nothing else. Set an expiry (90 days) and a calendar reminder to rotate it |
| `GITHUB_REPO` | `owner/repo`, e.g. `your-account/MiamiCoffeeApp` | The repo's URL |
| `USDA_FDC_API_KEY` | FoodData Central key | api.data.gov sign-up (free; 1,000 requests an hour) |
| `SESSION_SECRET` | 64 random hex characters | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `STAFF_PASSWORD_HASH` | The `scrypt$…` hash of the staff password | Step 2 |
| `OWNER_PASSPHRASE_HASH` | The `scrypt$…` hash of the owner passphrase | Step 2 |
| `CLAUDE_MODEL` | Optional. Used only for agents whose model isn't haiku, sonnet, opus or fable | Leave unset unless you have a reason |

Then **Deploys → Trigger deploy** so the Functions pick up the values.

Changing `SESSION_SECRET` signs everyone out and cancels any pending proposals (their signatures no longer match). Changing the staff password: hash the new one, replace `STAFF_PASSWORD_HASH`, redeploy, and tell the team.

## 4. Check it works

1. Open the site on your phone: the menu shows, **Español** switches the language, and Info shows the tax line and the FDA statements.
2. Install it (Android: the Install button in Info; iPhone: Share → Add to Home Screen). Turn on airplane mode and open it: the saved menu loads with an "offline" notice.
3. Go to `/console/`, sign in with the staff password, and ask Rafa: "Change the cortadito price to $4.00." A proposal card shows the change and "Waiting for owner approval."
4. Sign in again with the owner passphrase, open **Proposals**, type the passphrase and press **Approve and publish**. GitHub gets one commit starting `menu:` with `Proposed-by-agent`, `Requested-by`, `Approved-by` and `Proposal-id` lines, and Netlify redeploys in a minute or two.
5. In **Today**, mark an item sold out. The customer menu shows "Sold out today" within about a minute, and the flag clears at midnight Miami time.

## 5. Before opening day: confirm the starter menu

`data/menu.json` ships with **placeholder** items, prices and nutrition: cortadito, cafecito, café con leche, lavender latte, cold brew, guava pastelito, ham croqueta. The nutrition is marked "estimated" and shows "(est.)" to customers. Before customers use the menu:

- Replace the items and prices with your real menu (ask Rafa in the console, or edit in Claude Code).
- Confirm allergens and "may contain" with the kitchen and your bakery suppliers.
- Confirm each item's nutrition (supplier specs or a lab or recipe analysis). When confirmed, the item's `nutritionSource.status` becomes `"confirmed"` and the "(est.)" goes away.
- Confirm the caffeine figures with your roaster.

The FDA calorie-labeling rule for menus applies to chains with 20 or more locations. Showing calories here is voluntary but follows the same formats. Allergen and tax wording is planning guidance: check it with a Florida attorney or CPA.

## 6. Limits that protect you

- Rate limits are set in the code: sign-in 10 tries per minute per IP, chat 20 messages per minute per IP. Over the limit, the console says "Too many requests. Wait a minute and try again."
- Each chat answer is capped (4,000 tokens) and stops after 55 seconds. Long tasks go to **Jobs** (up to 15 minutes, background).
- The Claude Console spend limit is the final brake on cost.

## 7. If something goes wrong

- **A bad menu change went live:** Netlify → Deploys → pick the previous deploy → **Publish deploy** (instant). Then in GitHub, revert the `menu:` commit so `main` matches.
- **"The menu changed since this proposal":** someone pushed to `main` after the proposal was made. Ask the agent again; the new proposal starts from the current menu.
- **A token leaked:** revoke it at its source (GitHub, Claude Console or api.data.gov) first, then make a new one and update the Netlify variable and redeploy. For a leaked password or passphrase, make new hashes (step 2) and also change `SESSION_SECRET`.
- **Logs:** Netlify → Logs → Functions. Logs show which Function ran, the agent, timing and status, never message text, menu contents or secrets.

## Working on the code

See the project `README.md` for the local server (fake GitHub, Claude and USDA; nothing leaves your computer) and the tests.
