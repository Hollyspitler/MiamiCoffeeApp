// Example 3: bilingual menu row data → prices in USD for both languages, and the right lang attribute.
// Run: node knowledge/frontend-engineer/examples/03-prices-and-lang.mjs
import assert from "node:assert/strict";

const LOCALE = { en: "en-US", es: "es-US" };
export function rowModel(item, lang) {
  const price = new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: "USD" }).format(item.price);
  const name = item.name[lang] ?? item.name.en;
  // If we fell back to English inside a Spanish page, mark that span lang="en" for screen readers.
  const nameLang = item.name[lang] ? lang : "en";
  return { name, nameLang, price, label: `${name}, ${price}` };
}

const pastelito = { name: { en: "Guava & cheese pastelito", es: "Pastelito de guayaba y queso" }, price: 2.75 };
const espressoTonic = { name: { en: "Espresso tonic" }, price: 6.5 }; // Spanish name missing

assert.deepEqual(rowModel(pastelito, "en"), { name: "Guava & cheese pastelito", nameLang: "en", price: "$2.75", label: "Guava & cheese pastelito, $2.75" });
assert.equal(rowModel(pastelito, "es").price, "$2.75");
assert.equal(rowModel(pastelito, "es").nameLang, "es");
assert.deepEqual(rowModel(espressoTonic, "es"), { name: "Espresso tonic", nameLang: "en", price: "$6.50", label: "Espresso tonic, $6.50" });
console.log(rowModel(pastelito, "es"));
console.log("OK: prices stay in dollars in both languages; a missing translation falls back to English with lang=\"en\"");
/* In the page:
   span.lang = model.nameLang; span.textContent = model.name;
   On the language toggle: document.documentElement.lang = lang;
*/
