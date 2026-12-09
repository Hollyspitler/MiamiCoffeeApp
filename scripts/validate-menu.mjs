// Check data/menu.json (or a file you name) the same way the build, proposals and Approve do.
// Run: npm run validate [-- path/to/menu.json]
import { readFileSync } from "node:fs";
import { validateMenu } from "../netlify/functions/_lib/menu-validate.mjs";

const file = process.argv[2] ?? new URL("../data/menu.json", import.meta.url).pathname;
const menu = JSON.parse(readFileSync(file, "utf8"));
const r = validateMenu(menu);
for (const e of r.errors) console.log(`ERROR ${e}`);
for (const w of r.warnings) console.log(`WARN  ${w}`);
console.log(r.valid ? `VALID: ${menu.items.length} items, menu version ${menu.menuVersion}` : "INVALID");
process.exitCode = r.valid ? 0 : 1;
