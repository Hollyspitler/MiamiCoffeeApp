// Shared setup for Function tests: throwaway env values, in-memory Blobs, fake GitHub/Claude/USDA/Supabase.
import { randomBytes } from "node:crypto";
import { useMemoryStores } from "../netlify/functions/_lib/stores.mjs";
import { setGitHubFetch } from "../netlify/functions/_lib/github.mjs";
import { setClaudeClientFactory } from "../netlify/functions/_lib/claude.mjs";
import { setFdcFetch } from "../netlify/functions/_lib/fdc.mjs";
import { setAuthFetch } from "../netlify/functions/_lib/auth.mjs";
import { fakeGitHub, fakeClaude, fakeFdc, fakeSupabase } from "./fakes.mjs";

export const ORIGIN = "https://menu.test";

// Two accounts: the owner (super_admin) and a customer who registered (user). Tokens are Bearer values.
export async function setup() {
  const sb = fakeSupabase({ siteUrl: ORIGIN });
  setAuthFetch(sb.fetch);
  for (const k of ["SESSION_SECRET", "STAFF_PASSWORD_HASH", "OWNER_PASSPHRASE_HASH"]) delete process.env[k];
  Object.assign(process.env, {
    SUPABASE_URL: sb.url, SUPABASE_PUBLISHABLE_KEY: sb.publishableKey, PROPOSAL_SIGNING_SECRET: randomBytes(32).toString("hex"),
    ANTHROPIC_API_KEY: "test", GITHUB_TOKEN: "test", GITHUB_REPO: "owner/repo", USDA_FDC_API_KEY: "test",
  });
  const owner = sb.addUser("owner@menu.test", { role: "super_admin" });
  const customer = sb.addUser("customer@menu.test");
  const stores = useMemoryStores();
  const gh = fakeGitHub();
  setGitHubFetch(gh.fetch);
  const claude = fakeClaude();
  setClaudeClientFactory(() => claude.client);
  const fdc = fakeFdc();
  setFdcFetch(fdc.fetch);
  return { stores, gh, claude, fdc, sb, owner, customer, admin: sb.token(owner), user: sb.token(customer) };
}

export function request(path, { method = "GET", body, token, origin = ORIGIN, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  if (origin && method !== "GET") h.origin = origin;
  if (body !== undefined && !(body instanceof Uint8Array)) h["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, { method, headers: h, body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body) });
}

export async function sse(res) {
  const text = await res.text();
  return text.split("\n\n").filter(Boolean).map((block) => {
    const event = /^event: (.*)$/m.exec(block)?.[1];
    const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? "null");
    return { event, data };
  });
}
