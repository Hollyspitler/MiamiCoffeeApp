// Example 2: why menu/agent text goes in with textContent, not innerHTML (MDN's img-onerror case).
// Run: npm i -D jsdom && node knowledge/frontend-engineer/examples/02-render-safely.mjs
import assert from "node:assert/strict";
let JSDOM;
try { ({ JSDOM } = await import("jsdom")); } catch { console.error("Install first: npm i -D jsdom"); process.exit(1); }

const dom = new JSDOM(`<ul id="menu"></ul>`, { runScripts: "outside-only" });
const { document } = dom.window;
const hostile = { name: "Latte <img src='x' onerror='window.pwned=true'>", price: 5.95 };

// WRONG: parses the name as HTML, creating an <img> with an onerror handler
const bad = document.createElement("li");
bad.innerHTML = `${hostile.name} — $${hostile.price.toFixed(2)}`;
assert.equal(bad.querySelectorAll("img[onerror]").length, 1, "innerHTML created a live element with a handler");

// RIGHT: text stays text
export function menuRow(doc, item) {
  const li = doc.createElement("li");
  const name = doc.createElement("span"); name.className = "name"; name.textContent = item.name;
  const price = doc.createElement("span"); price.className = "price";
  price.textContent = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(item.price);
  li.append(name, " — ", price);
  return li;
}
const good = menuRow(document, hostile);
document.getElementById("menu").append(good);
assert.equal(good.querySelectorAll("img").length, 0);
assert.equal(good.textContent, "Latte <img src='x' onerror='window.pwned=true'> — $5.95");
assert.equal(dom.window.pwned, undefined);
console.log("OK: innerHTML would have created an <img onerror>; textContent renders the same string harmlessly");
