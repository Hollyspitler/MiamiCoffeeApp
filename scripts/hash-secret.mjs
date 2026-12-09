// Make the value for STAFF_PASSWORD_HASH or OWNER_PASSPHRASE_HASH (scrypt N=2^17, r=8, p=1).
// Run: npm run hash   — it asks for the secret without echoing it, and prints only the hash.
// Paste the hash into Netlify (Site configuration → Environment variables). Never commit it.
import { createInterface } from "node:readline";
import { hashSecret } from "../netlify/functions/_lib/passwords.mjs";

async function ask(prompt) {
  if (!process.stdin.isTTY) {
    // Piped input (e.g. from a password manager): read one line.
    const rl = createInterface({ input: process.stdin });
    for await (const line of rl) { rl.close(); return line; }
    return "";
  }
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  let s = "";
  for await (const chunk of process.stdin) {
    for (const ch of chunk.toString("utf8")) {
      if (ch === "\r" || ch === "\n") { process.stdin.setRawMode(false); process.stdout.write("\n"); process.stdin.pause(); return s; }
      if (ch === "\u0003") process.exit(130);
      if (ch === "\u007f") s = s.slice(0, -1); else s += ch;
    }
  }
  return s;
}

const secret = await ask("Secret to hash (input hidden): ");
if (secret.length < 12) { console.error("Use at least 12 characters (a few random words is best)."); process.exit(1); }
console.log(await hashSecret(secret));
