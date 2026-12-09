// Example 1: check a manifest against MDN's Chromium installability minimum plus our iOS needs.
// Run: node knowledge/pwa-mobile-engineer/examples/01-check-manifest.mjs [path/to/manifest.webmanifest]
// Rules: knowledge/pwa-mobile-engineer/docs/web-app-manifest.md
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export function checkManifest(m) {
  const problems = [];
  if (!m.name && !m.short_name) problems.push("needs name or short_name");
  if ((m.short_name ?? m.name ?? "").length > 12) problems.push("short_name longer than ~12 chars gets cut off on phones");
  const sizes = new Set((m.icons ?? []).flatMap((i) => (i.sizes ?? "").split(" ")));
  for (const s of ["192x192", "512x512"]) if (!sizes.has(s)) problems.push(`missing ${s} icon`);
  if (!(m.icons ?? []).some((i) => (i.purpose ?? "").includes("maskable"))) problems.push("no maskable icon (Android may clip the logo)");
  if (!m.start_url) problems.push("needs start_url");
  if (!m.display && !m.display_override) problems.push("needs display or display_override");
  if (m.display && m.display !== "standalone") problems.push("iOS only supports standalone");
  if (m.prefer_related_applications === true) problems.push("prefer_related_applications must be false or absent");
  return problems;
}

const ours = {
  name: "Miami Coffee Co.", short_name: "Miami Coffee", id: "/", start_url: "/?source=pwa",
  scope: "/", display: "standalone", background_color: "#FFF8F0", theme_color: "#3B2416",
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};
assert.deepEqual(checkManifest(ours), []);

const broken = { short_name: "Miami Coffee Company", icons: [{ src: "/a.png", sizes: "192x192" }], display: "minimal-ui" };
const found = checkManifest(broken);
console.log("Broken manifest problems:\n - " + found.join("\n - "));
assert.equal(found.length, 5);

if (process.argv[2]) {
  const p = checkManifest(JSON.parse(readFileSync(process.argv[2], "utf8")));
  console.log(p.length ? p : "Your manifest passes.");
}
console.log("OK: our manifest passes, the broken one is caught");
