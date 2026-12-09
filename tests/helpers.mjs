// Shared setup for Function tests: throwaway env values, in-memory Blobs, fake GitHub/Claude/USDA.
import { randomBytes } from "node:crypto";
import { useMemoryStores } from "../netlify/functions/_lib/stores.mjs";
import { setGitHubFetch } from "../netlify/functions/_lib/github.mjs";
import { setClaudeClientFactory } from "../netlify/functions/_lib/claude.mjs";
import { setFdcFetch } from "../netlify/functions/_lib/fdc.mjs";
import { hashSecret } from "../netlify/functions/_lib/passwords.mjs";
import { fakeGitHub, fakeClaude, fakeFdc } from "./fakes.mjs";

export const ORIGIN = "https://menu.test";
export const STAFF_PASSWORD = "test staff password";
export const OWNER_PASSPHRASE = "test owner passphrase words";

let hashes;
export async function setup() {
  hashes ??= {
    staff: await hashSecret(STAFF_PASSWORD, { n: 2 ** 12 }),
    owner: await hashSecret(OWNER_PASSPHRASE, { n: 2 ** 12 }),
  };
  Object.assign(process.env, {
    SESSION_SECRET: randomBytes(32).toString("hex"), STAFF_PASSWORD_HASH: hashes.staff, OWNER_PASSPHRASE_HASH: hashes.owner,
    ANTHROPIC_API_KEY: "test", GITHUB_TOKEN: "test", GITHUB_REPO: "owner/repo", USDA_FDC_API_KEY: "test",
  });
  const stores = useMemoryStores();
  const gh = fakeGitHub();
  setGitHubFetch(gh.fetch);
  const claude = fakeClaude();
  setClaudeClientFactory(() => claude.client);
  const fdc = fakeFdc();
  setFdcFetch(fdc.fetch);
  return { stores, gh, claude, fdc };
}

export function request(path, { method = "GET", body, cookie, origin = ORIGIN, headers = {} } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  if (origin && method !== "GET") h.origin = origin;
  if (body !== undefined && !(body instanceof Uint8Array)) h["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, { method, headers: h, body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body) });
}

export const cookieOf = (res) => res.headers.get("set-cookie")?.split(";")[0];

export async function login(handler, password, name = "Ana") {
  const res = await handler(request("/api/staff/login", { method: "POST", body: { name, password } }));
  return { res, cookie: cookieOf(res) };
}

export async function sse(res) {
  const text = await res.text();
  return text.split("\n\n").filter(Boolean).map((block) => {
    const event = /^event: (.*)$/m.exec(block)?.[1];
    const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? "null");
    return { event, data };
  });
}
