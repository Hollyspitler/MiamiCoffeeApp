// Run from the repo root: node knowledge/reviews-responder/examples/01-draft-reply.mjs
import assert from "node:assert/strict";
const RISK = /\b(allerg\w*|sick|ill|hospital|reaction|hives|epipen|alergi\w*|enferm\w*)\b/i;
export function draftReply(review, lang = "en") {
  if (RISK.test(review.text)) return { escalate: true, draft: lang === "es" ? "Gracias por avisarnos. Por favor escríbanos directamente para hablar de lo que pasó." : "Thank you for telling us. Please contact us directly so we can talk about what happened." };
  const good = review.stars >= 4;
  return { escalate: false, draft: good ? "Thank you for the kind words! We'll have your cafecito ready next time." : "Thank you for the honest feedback. We're sorry we missed the mark and would love another chance." };
}
assert.equal(draftReply({ stars: 1, text: "I had an allergic reaction" }).escalate, true);
assert.match(draftReply({ stars: 5, text: "Best colada" }).draft, /Thank you/);
console.log("OK: allergy review escalated; others get a short draft for the owner to post");
