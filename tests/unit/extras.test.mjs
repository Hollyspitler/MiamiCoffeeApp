// Allergy ticket codes, staff quiz, menu health score, and the claim rules on every new string in three languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVOIDABLE, hasForbiddenClaim } from "../../public/js/menu-core.js";
import { encodeAvoid, decodeAvoid, ticketUrl, QUIZ, CHECKLIST, scoreQuiz, parseRows, healthScore, SAMPLES } from "../../public/js/extras-core.js";
import { xs } from "../../public/js/extras-strings.js";

test("ticket code: every single allergen and 2,000 random lists round-trip; 5 characters for the original 25 ids, 8 once a newer id is used", () => {
  for (const id of AVOIDABLE) assert.deepEqual(decodeAvoid(encodeAvoid([id])), [id]);
  assert.deepEqual(decodeAvoid(encodeAvoid([])), []);
  assert.deepEqual(decodeAvoid(encodeAvoid(AVOIDABLE)), AVOIDABLE);
  let seed = 7;
  for (let i = 0; i < 2000; i++) {
    const ids = AVOIDABLE.filter(() => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % 3 === 0);
    const code = encodeAvoid(ids);
    assert.match(code, ids.some((x) => AVOIDABLE.indexOf(x) >= 25) ? /^[0-9A-HJKMNP-TV-Z]{8}$/ : /^[0-9A-HJKMNP-TV-Z]{5}$/);
    assert.deepEqual(decodeAvoid(code), ids);
  }
  assert.equal(decodeAvoid(encodeAvoid(["milk"]).toLowerCase())[0], "milk", "case-insensitive");
  assert.equal(encodeAvoid(["milk", "sesame", "cinnamon"]).length, 5, "tickets made before the new tags still look the same");
  assert.deepEqual(decodeAvoid("0000G"), AVOIDABLE.filter((_, i) => i === 4), "an old 5-character code still decodes (G = bit 4: tree-nuts)");
  for (const bad of ["", "ABC", "UUUUU", "abcdef", null, "!!!!!"]) assert.equal(decodeAvoid(bad), null, String(bad));
  assert.equal(ticketUrl("https://x.test", ["milk"]), `https://x.test/#ticket/${encodeAvoid(["milk"])}`);
});

test("staff quiz: five questions, three languages, one right answer each, scoring", () => {
  assert.equal(QUIZ.length, 5);
  for (const q of QUIZ) for (const lg of ["en", "es", "ht"]) { assert.equal(q.o[lg].length, 3); assert.ok(q.q[lg] && q.why[lg]); assert.ok(q.a >= 0 && q.a < 3); }
  assert.equal(scoreQuiz(QUIZ.map((q) => q.a)), 5);
  assert.equal(scoreQuiz(QUIZ.map(() => -1)), 0);
  for (const lg of ["en", "es", "ht"]) assert.equal(CHECKLIST[lg].length, CHECKLIST.en.length);
});

test("health score: weak sample scores low, well-labeled sample scores high, rules are explicit", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const weak = healthScore(parseRows(SAMPLES.weak), now), good = healthScore(parseRows(SAMPLES.good), now);
  assert.ok(weak.score < 45 && good.score > 90, `${weak.score} ${good.score}`);
  assert.deepEqual(weak.tips.sort(), ["allergens", "calories", "languages", "reviewed"]);
  assert.deepEqual(good.tips, []);
  assert.equal(healthScore([], now).score, 0);
  const one = (r) => healthScore([{ name: "x", allergens: "milk", calories: 190, languages: 3, reviewed: "2026-06-01", ...r }], now);
  assert.equal(one({}).score, 100);
  assert.equal(one({ allergens: null }).parts.allergens, 0);
  assert.equal(one({ allergens: "none" }).parts.allergens, 100, "'none' counts as listed");
  assert.equal(one({ calories: 187 }).parts.calories, 0, "not FDA-rounded");
  assert.equal(one({ calories: 48 }).parts.calories, 0);
  assert.equal(one({ calories: 50 }).parts.calories, 100);
  assert.equal(one({ languages: 2 }).parts.languages, 75);
  assert.equal(one({ reviewed: "2025-01-01" }).parts.reviewed, 0, "older than a year");
  const rows = parseRows("A | milk | 190 | en,es,ht | 2026-12-01\n\n  \nB||||");
  assert.equal(rows.length, 2); assert.equal(rows[1].allergens, null);
  assert.equal(parseRows("x\n".repeat(40)).length, 25, "input is capped");
  assert.ok(parseRows("<script> | milk | 1 | en")[0].name.length <= 60);
});

test("every new string in en, es and ht avoids forbidden claims (the product name 'Allergy Safe Mode' is the one allowed phrase)", () => {
  const flat = (v) => (typeof v === "function" ? flat(v(2, 3)) : Array.isArray(v) ? v.flatMap(flat) : v && typeof v === "object" ? Object.values(v).flatMap(flat) : [String(v)]);
  for (const lg of ["en", "es", "ht"]) {
    const texts = [...flat(xs(lg)), ...flat(QUIZ.map((q) => [q.q[lg], q.o[lg], q.why[lg]])), ...CHECKLIST[lg]];
    for (const text of texts) assert.equal(hasForbiddenClaim(text.replaceAll("Allergy Safe Mode", "")), false, `${lg}: ${text}`);
  }
  assert.deepEqual(Object.keys(xs("es")).sort(), Object.keys(xs("en")).sort());
  assert.deepEqual(Object.keys(xs("ht")).sort(), Object.keys(xs("en")).sort());
});
