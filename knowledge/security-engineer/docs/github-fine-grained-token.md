# GitHub fine-grained personal access token (decision D3)

Sources (checked 2026-12-09):
- Managing your personal access tokens: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- Endpoint permissions (contents, git trees/commits/refs): https://docs.github.com/en/rest/repos/contents · https://docs.github.com/en/rest/git/trees · https://docs.github.com/en/rest/git/commits · https://docs.github.com/en/rest/git/refs

## Create it (owner does this, never an agent)

GitHub → profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token** (email must be verified).

| Field | Value | Why |
|---|---|---|
| Resource owner | Holly's account | A token can only reach resources its owner controls |
| Expiration | **90 days** | GitHub allows 1–366 days or none (default 30). An org can cap it. Always set one |
| Repository access | **Only select repositories → MiamiCoffeeApp** | GitHub advises minimal access. Public repos are readable anyway |
| Repository permissions | **Contents: Read and write** (Metadata: read is added automatically) | Covers GET contents, git ref/commit reads, and trees/commits/ref updates |
| Workflows | **No access** | Changes under `.github/workflows` need Workflows write, so leaving it out blocks them at GitHub's end too |
| Everything else | No access | Least privilege |

## Handling rules

- GitHub: "Treat your access tokens like passwords." Store it only as `GITHUB_TOKEN` in Netlify (**Production context only**). Never in the repo, chat, logs or screenshots.
- GitHub removes tokens unused for a year and recommends an expiry as well. Put the rotation date in the calendar. Rotate also if the token may have leaked: revoke in GitHub first, then update Netlify and redeploy.
- On the Free plan (D2) the variable also reaches the build. Check `scripts/` never prints environment variables.

## Limitations to know (GitHub docs)

Fine-grained tokens currently can't contribute to repos where you're an outside collaborator, access several orgs at once, access Packages, call the Checks API, or reach user-owned Projects. None of these affect the console.

## What a leaked token could do

Read and write file contents of **this repo only**, which means push to `main` and so redeploy production. It can't change workflows, settings or other repos. That's why the token stays server-side, Production-only, and behind owner auth + signed proposals.
