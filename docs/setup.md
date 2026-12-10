# Setup: putting the menu app and Agent Console live on Netlify

This page is for the owner. You do this once. After that, the customer menu works offline on phones, and admins (`super_admin`) can use the Agent Console at `/console/`.

**The repo is public.** Never put a key, token or password in a file, a commit, an issue or a chat. Secrets go **only** into Netlify environment variables, and only the Functions read them. The two Supabase values (project URL and **publishable** key) are public by design. **Never** use a Supabase secret key (`sb_secret_…`) or the `service_role` key anywhere in this app: the build refuses them.

## 1. Connect the repo to Netlify

1. Netlify → **Add new project → Import an existing project** → GitHub → this repo, branch `main`.
2. Netlify reads `netlify.toml`: build command `npm run build`, publish folder `public`, Functions in `netlify/functions`, Node 22. Don't change these in the UI.
3. Production deploys from `main`. Every push to `main`, including an owner Approve in the console, redeploys the live menu.

The customer menu works with no environment variables. The console and its Functions need the ones below. Until they are set, the console answers with a 503 that names only the missing variable.

## 2. Supabase sign-in (Supabase dashboard)

Sign-in uses Supabase Auth (decisions D8–D10). The `profiles` table, its row level security and triggers are in `supabase/migrations/0001_profiles.sql` and were applied to the project on 2026-12-10. To apply it to a new project, paste that file into **SQL Editor** and run it once.

In the Supabase dashboard of your project:

1. **Authentication → URL Configuration:**
   - **Site URL:** your production address, e.g. `https://miami-best-coffee-shop.netlify.app`.
   - **Redirect URLs:** exactly `https://<your site>/console/` and `https://<your site>/console/reset/`. Add `http://localhost:4173/**` only if you develop locally against the real project.
2. **Authentication → Sign In / Providers → Email:** keep **Confirm email** on. Minimum password length 8 or more.
3. **Authentication → Emails → Templates:** change the link in two templates so the console can verify it (the `token_hash` pattern):
   - **Confirm signup:** `{{ .SiteURL }}/console/?token_hash={{ .TokenHash }}&type=email`
   - **Reset password:** `{{ .SiteURL }}/console/reset/?token_hash={{ .TokenHash }}&type=recovery`
4. **Emails (custom SMTP):** Supabase's built-in sender only delivers to addresses on your Supabase team, about 2 emails an hour. That's enough for you to sign up. Before anyone else needs a confirmation or reset email, set up a sender (Resend, Postmark, Amazon SES…) under **Authentication → Emails → SMTP settings**. Enter its password there, never in Netlify or the repo.
5. **Continue with Google:**
   - In Google Cloud → **Google Auth Platform**: set up the consent screen (scopes: `openid`, email, profile only), then create an **OAuth client** of type **Web application**. **Authorized JavaScript origins:** your site address. **Authorized redirect URI:** `https://<project-ref>.supabase.co/auth/v1/callback`.
   - In Supabase → **Authentication → Sign In / Providers → Google:** turn it on and paste the client ID and client secret (that secret stays in Supabase).
6. **Recommended: JWT signing keys.** **Project Settings → JWT Keys → Migrate JWT secret**, then rotate to the new **ES256** key. The Functions then check tokens locally instead of asking Supabase on every request. It works either way.
7. **API keys:** copy the **Project URL** and the **publishable** key (`sb_publishable_…`) for step 3.

## 3. Environment variables (Netlify → Project configuration → Environment variables)

Set the secrets as **secret** where Netlify offers it, with the scope **Functions** and the context **Production** (D1: the console works on production only). The two `SUPABASE_` values are not secret and must reach the **build** too (the default "All scopes"), because the build writes them into the console page. They were added to this site on 2026-12-10.

| Variable | What to put in it | Where it comes from |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API key | Claude Console → API keys. Also set a **monthly spend limit** there (for example $20 to start) |
| `GITHUB_TOKEN` | Fine-grained personal access token (D3) | GitHub → Settings → Developer settings → Fine-grained tokens. **Repository access: only this repo. Permissions: Contents read and write.** Nothing else. Set an expiry (90 days) and a calendar reminder to rotate it |
| `GITHUB_REPO` | `owner/repo`, e.g. `your-account/MiamiCoffeeApp` | The repo's URL |
| `USDA_FDC_API_KEY` | FoodData Central key | api.data.gov sign-up (free; 1,000 requests an hour) |
| `SUPABASE_URL` | The Project URL, `https://<project-ref>.supabase.co` | Step 2. Public value; also needed by the build |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key, `sb_publishable_…` | Step 2. Public value; also needed by the build |
| `PROPOSAL_SIGNING_SECRET` | 64 random hex characters (signs proposals so they can't be changed before Approve) | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Until it is set, the old `SESSION_SECRET` is used |
| `POLL_PRESENTER_CODE` | Optional, a short code **you choose** (a secret in practice: it resets the class poll). Without it only a signed-in `super_admin` can reset | Class demo (docs/demo.md, ADR 0017) |
| `SQUARE_ACCESS_TOKEN` | Optional **secret**. A Square **sandbox** access token (read scope: items). Without it `/api/square/sync` answers "not configured" | Square Developer Dashboard (sandbox). ADR 0014 |
| `SQUARE_ENV` | Optional. `production` switches to `connect.squareup.com`; default is the sandbox host | Only after you decide to use a real Square account |
| `SQUARE_VERSION` | Optional. Overrides the pinned Square API version (unverified default, ADR 0014) | Square API docs |
| `INSIGHTS_ENABLED` | Optional. `1` turns on anonymous opt-in counts (OFF by default; the privacy note changes when it is on, ADR 0016) | Your decision |
| `NWS_USER_AGENT` | Optional, **not a secret**. How the live-weather Function (D13, proposed) identifies itself to the National Weather Service, e.g. `MiamiCoffeeCo-menu/1.0 (contact: you@yourdomain)`. NWS asks API clients to include contact information. Without it a generic one is sent | Use an address you read. Don't use a personal one if the repo is public: it is only set in Netlify |
| `CLAUDE_MODEL` | Optional. Used only for agents whose model isn't haiku, sonnet, opus or fable | Leave unset unless you have a reason |

Then **Deploys → Trigger deploy** so the Functions pick up the values.

Changing `PROPOSAL_SIGNING_SECRET` cancels any pending proposals (their signatures no longer match). After the switch to Supabase you can delete the old `SESSION_SECRET`, `STAFF_PASSWORD_HASH` and `OWNER_PASSPHRASE_HASH` (once `PROPOSAL_SIGNING_SECRET` is set).

## 3b. Make yourself the first admin

1. Open `/console/` and choose **Create an account** (or **Continue with Google**). Confirm the email.
2. You'll see **No access**: every new account starts as a regular `user`.
3. In Supabase → **SQL Editor**, run (with your own email):

   ```sql
   update public.profiles set role = 'super_admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

4. Reload `/console/`: the console opens. Nobody can make themselves an admin; only this SQL editor can change a role. To remove someone's access, run the same with `role = 'user'`: it applies on their very next request.

## 4. Check it works

1. Open the site on your phone: the menu shows, **Español** switches the language, and Info shows the tax line and the FDA statements.
2. Install it (Android: the Install button in Info; iPhone: Share → Add to Home Screen). Turn on airplane mode and open it: the saved menu loads with an "offline" notice.
3. Go to `/console/`, log in as your admin account, and ask Rafa: "Change the cortadito price to $4.00." A proposal card shows the change and "Waiting for approval."
4. Press **Approve and publish**. GitHub gets one commit starting `menu:` with `Proposed-by-agent`, `Requested-by` (your Supabase user id, never an email), `Approved-by` and `Proposal-id` lines, and Netlify redeploys in a minute or two.
5. Log in with a second, regular account: it sees **No access**, and every console request it makes is refused (403).
6. In **Today**, mark an item sold out. The customer menu shows "Sold out today" within about a minute, and the flag clears at midnight Miami time.

## 5. Before opening day: confirm the starter menu

`data/menu.json` ships with **placeholder** items, prices and nutrition: cortadito, cafecito, café con leche, lavender latte, cold brew, guava pastelito, ham croqueta. The nutrition is marked "estimated" and shows "(est.)" to customers. Before customers use the menu:

- Replace the items and prices with your real menu (ask Rafa in the console, or edit in Claude Code).
- Confirm allergens and "may contain" with the kitchen and your bakery suppliers.
- Confirm each item's nutrition (supplier specs or a lab or recipe analysis). When confirmed, the item's `nutritionSource.status` becomes `"confirmed"` and the "(est.)" goes away.
- Confirm the caffeine figures with your roaster.

The FDA calorie-labeling rule for menus applies to chains with 20 or more locations. Showing calories here is voluntary but follows the same formats. Allergen and tax wording is planning guidance: check it with a Florida attorney or CPA.

## 6. Limits that protect you

- Rate limits: Supabase limits sign-in, sign-up and email sends per IP; in the code, chat allows 20 messages and nutrition estimates 10 per minute per IP. Over the limit, the console says "Too many requests. Wait a minute and try again."
- Each chat answer is capped (4,000 tokens) and stops after 55 seconds. Long tasks go to **Jobs** (up to 15 minutes, background).
- The Claude Console spend limit is the final brake on cost.

## 7. If something goes wrong

- **A bad menu change went live:** Netlify → Deploys → pick the previous deploy → **Publish deploy** (instant). Then in GitHub, revert the `menu:` commit so `main` matches.
- **"The menu changed since this proposal":** someone pushed to `main` after the proposal was made. Ask the agent again; the new proposal starts from the current menu.
- **A token leaked:** revoke it at its source (GitHub, Claude Console or api.data.gov) first, then make a new one and update the Netlify variable and redeploy. If an admin account may be compromised: demote it in SQL (step 3b), then in Supabase → Authentication → Users, sign the user out or delete them.
- **Sign-in says "unavailable":** Supabase is down or the project is paused (Free projects pause after a week without activity; resume it in the dashboard). The customer menu keeps working.
- **Logs:** Netlify → Logs → Functions. Logs show which Function ran, the agent, timing and status, never message text, menu contents or secrets.

## Working on the code

See the project `README.md` for the local server (fake GitHub, Claude and USDA; nothing leaves your computer) and the tests.
