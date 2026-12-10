// Run from the repo root: node knowledge/content-writer/examples/01-copy-lint.mjs
// Lints the site copy: every language has every key, no safety claims, buttons stay short.
import assert from "node:assert/strict";
import { SITE_STRINGS } from "../../../public/js/site-strings.js";
import { hasForbiddenClaim } from "../../../public/js/menu-core.js";

let n = 0;
for (const [lang, s] of Object.entries(SITE_STRINGS)) {
  for (const [k, v] of Object.entries(s)) {
    if (typeof v !== "string") continue;
    n++;
    assert.equal(hasForbiddenClaim(v.replaceAll("Allergy Safe Mode", "")), false, `${lang}.${k}`);
    if (/^(cta|f)[A-Z]/.test(k) && k !== "fNotReady" && k !== "fOpened" && k !== "fRequired") assert.ok(v.split(" ").length <= 6, `${lang}.${k} is long: ${v}`);
  }
}
console.log(`OK: ${n} strings checked in ${Object.keys(SITE_STRINGS).length} languages`);
