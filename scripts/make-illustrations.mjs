// Original "Hot Miami" illustrations for every menu item and the site's placeholder scenes. Drawn from scratch as SVG shapes
// (no stock photos, no other café's art). Every file is marked "Illustration – real photo coming" in <title>/<desc>, and
// docs/placeholders.md lists each one to replace with a real photo.
// Run: node scripts/make-illustrations.mjs   → public/images/menu/<id>.svg, public/images/placeholders/*.svg, public/demo/sample-menu-photo.svg
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const menu = JSON.parse(readFileSync(`${root}data/menu.json`, "utf8"));
const INK = "#2a1a10", CREAM = "#fff3e4", WHITE = "#fffdf9";
const o = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

// Sky palettes by menu category: [top, bottom, sun]
const SKY = {
  espresso: ["#ff9a5a", "#ff4f8b", "#ffd27a"], "iced-coffee": ["#ffb36b", "#ff6f91", "#ffe08a"], cold: ["#5fd3cf", "#ffb98a", "#ffe08a"],
  frozen: ["#ff7aa8", "#ffb36b", "#ffe08a"], tea: ["#7fd6b0", "#ffd9a0", "#fff0a8"], refreshers: ["#ffd24a", "#ff7a6b", "#fff0a8"],
  smoothies: ["#ff7aa8", "#ffc86b", "#ffe9a8"], juices: ["#ffb347", "#ff7a59", "#fff0a8"], chocolate: ["#c4365d", "#ff9a5a", "#ffd27a"],
  pastries: ["#ffb36b", "#ff6f91", "#ffe08a"], cookies: ["#5fd3cf", "#ffd9a0", "#ffe08a"], donuts: ["#ff7aa8", "#ffd24a", "#fff0a8"],
  desserts: ["#b76bd3", "#ff9a8b", "#ffe08a"], breakfast: ["#ffc24a", "#ff7a6b", "#fff0a8"], food: ["#ff9a5a", "#c4365d", "#ffd27a"],
  sandwiches: ["#ff8a4a", "#d63a6a", "#ffd27a"], "wraps-salads": ["#9bd86a", "#ffb36b", "#fff0a8"],
};

// ---------- scene pieces ----------
function palm(x, y, s = 1, flip = 1) {
  const fr = [-70, -35, 0, 35, 70, 110, -110].map((a) =>
    `<path d="M0 0 q60 -50 130 -10 q-60 -5 -130 10z" fill="#0b6b73" ${o(3)} transform="rotate(${a} 0 0)"/>`).join("");
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M0 330 Q10 160 0 0" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M0 330 Q10 160 0 0" fill="none" stroke="#8a5a3a" stroke-width="9" stroke-linecap="round"/><g>${fr}</g></g>`;
}
function sun(cx, cy, r, color, band) {
  let stripes = "";
  for (let i = 0; i < 4; i++) stripes += `<rect x="${cx - r}" y="${cy + 6 + i * 20}" width="${r * 2}" height="${5 + i * 3}" fill="${band}"/>`;
  return `<defs><clipPath id="sunclip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/><g clip-path="url(#sunclip)">${stripes}</g>`;
}
function deco(x, y, s = 1) { // art-deco building
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="0" width="110" height="170" fill="#fff3e4" ${o(3)}/><rect x="14" y="-26" width="82" height="26" fill="#ffb3c9" ${o(3)}/><rect x="34" y="-48" width="42" height="22" fill="#5fd3cf" ${o(3)}/>
  ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${14 + c * 32}" y="${18 + r * 44}" width="22" height="30" fill="#5fd3cf" ${o(2)}/>`).join("")).join("")}</g>`;
}
function backdrop(key, { skyline = true, palms = true } = {}) {
  const [top, bot, sunC] = SKY[key] ?? SKY.espresso;
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>
  <rect width="800" height="600" fill="url(#sky)"/>${sun(590, 190, 92, sunC, bot)}
  ${skyline ? `${deco(120, 270, 0.85)}${deco(540, 300, 0.75)}` : ""}${palms ? `${palm(70, 140, 0.75)}${palm(745, 160, 0.65, -1)}` : ""}
  <path d="M0 450 Q400 425 800 450 V600 H0Z" fill="${CREAM}" ${o(4)}/><path d="M0 478 Q400 458 800 478" fill="none" stroke="#f0d9bf" stroke-width="3"/>`;
}
const shadow = (rx = 190) => `<ellipse cx="400" cy="480" rx="${rx}" ry="17" fill="${INK}" opacity=".2"/>`;
const steam = (x = 400, y = 270) => [-30, 0, 30].map((d, i) => `<path d="M${x + d} ${y} q-14 -22 0 -44 q14 -22 0 -44" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="${0.85 - i * 0.1}"/>`).join("");
const ice = (pts) => pts.map(([x, y, r]) => `<rect x="${x}" y="${y}" width="46" height="46" rx="9" fill="#fff" fill-opacity=".55" stroke="#fff" stroke-width="3" transform="rotate(${r} ${x + 23} ${y + 23})"/>`).join("");
const straw = (color, x1 = 440, y1 = 110, x2 = 405, y2 = 330) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="12" stroke-linecap="round"/>`;

// ---------- drinks ----------
function cup({ liquid = "#6b3a1f", foam = null, scale = 1, steamOn = true, tag = false, dx = 0 }) {
  return `<g transform="translate(${400 + dx} 470) scale(${scale}) translate(-400 -470)">${shadow(180)}
  <ellipse cx="400" cy="466" rx="165" ry="24" fill="${WHITE}" ${o()}/>
  ${steamOn ? steam(400, 290) : ""}
  <path d="M490 340 q70 4 52 54 q-14 34 -60 28" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M490 340 q70 4 52 54 q-14 34 -60 28" fill="none" stroke="${WHITE}" stroke-width="14" stroke-linecap="round"/>
  <path d="M305 330 H495 Q495 448 400 448 Q305 448 305 330Z" fill="${WHITE}" ${o()}/>
  <ellipse cx="400" cy="330" rx="95" ry="17" fill="${liquid}" ${o()}/>${foam ? `<ellipse cx="400" cy="328" rx="62" ry="10" fill="${foam}"/>` : ""}
  <path d="M330 385 q70 30 140 0" fill="none" stroke="#ff4f8b" stroke-width="7" stroke-linecap="round"/>
  ${tag ? `<path d="M470 336 q40 -10 40 40" fill="none" stroke="${INK}" stroke-width="3"/><rect x="500" y="372" width="26" height="30" rx="4" fill="#ffd27a" ${o(3)}/>` : ""}</g>`;
}
function mug({ liquid = "#6b3a1f", top = "foam", art = true, color = "#ff6f91", topColor = "#f5dcb8" }) {
  const tops = {
    foam: `<ellipse cx="395" cy="318" rx="100" ry="26" fill="${topColor}" ${o()}/>${art ? `<path d="M395 330 q-26 -14 -12 -26 q12 -8 12 6 q0 -14 12 -6 q14 12 -12 26z" fill="${liquid}"/>` : ""}`,
    marsh: `<ellipse cx="395" cy="318" rx="100" ry="24" fill="${liquid}" ${o()}/>${[[350, 290], [395, 280], [440, 292], [372, 304], [420, 306]].map(([x, y]) => `<rect x="${x - 17}" y="${y - 14}" width="34" height="28" rx="8" fill="#fff" ${o(3)}/>`).join("")}`,
    whip: `<ellipse cx="395" cy="318" rx="100" ry="24" fill="${liquid}" ${o()}/><path d="M330 316 q8 -48 65 -56 q58 8 66 56 q-66 20 -131 0z" fill="#fffdf9" ${o()}/><path d="M360 290 q35 -22 70 0" fill="none" stroke="${INK}" stroke-width="3"/><path d="M350 304 q45 -22 90 0" fill="none" stroke="#c97b3a" stroke-width="6" stroke-linecap="round"/>`,
    none: `<ellipse cx="395" cy="318" rx="100" ry="24" fill="${liquid}" ${o()}/>`,
  };
  return `${shadow(170)}${top === "none" || top === "marsh" || top === "whip" ? "" : ""}${steam(395, 275)}
  <path d="M490 345 q75 0 66 56 q-10 50 -72 38" fill="none" stroke="${INK}" stroke-width="26" stroke-linecap="round"/><path d="M490 345 q75 0 66 56 q-10 50 -72 38" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round"/>
  <path d="M290 318 H500 V430 Q500 468 462 468 H328 Q290 468 290 430Z" fill="${color}" ${o()}/>${tops[top]}
  <path d="M310 398 q85 24 170 0" fill="none" stroke="#fff3e4" stroke-width="7" stroke-linecap="round" opacity=".85"/>`;
}
const garnishes = {
  lemon: `<g transform="translate(480 205)"><circle r="42" fill="#ffe14a" ${o()}/><circle r="30" fill="#fff6a8"/>${[0, 60, 120].map((a) => `<line x1="0" y1="-30" x2="0" y2="30" stroke="#ffe14a" stroke-width="4" transform="rotate(${a})"/>`).join("")}</g>`,
  orange: `<g transform="translate(480 205)"><circle r="42" fill="#ff9a2e" ${o()}/><circle r="30" fill="#ffc46b"/>${[0, 45, 90, 135].map((a) => `<line x1="0" y1="-30" x2="0" y2="30" stroke="#ff9a2e" stroke-width="4" transform="rotate(${a})"/>`).join("")}</g>`,
  mint: `<g transform="translate(330 190)"><path d="M0 20 q-30 -40 -4 -64 q30 22 4 64z" fill="#2fa86b" ${o(3)}/><path d="M6 22 q30 -40 62 -30 q-14 36 -62 30z" fill="#3cc47e" ${o(3)}/></g>`,
  strawberry: `<g transform="translate(480 200)"><path d="M0 -34 q40 0 36 30 q-8 40 -36 54 q-28 -14 -36 -54 q-4 -30 36 -30z" fill="#e0245e" ${o()}/><path d="M-20 -34 l20 -16 l20 16z" fill="#2fa86b" ${o(3)}/>${[[-12, -8], [10, -4], [0, 14], [-8, 24], [14, 18]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="4" fill="#ffe9a8"/>`).join("")}</g>`,
  hibiscus: `<g transform="translate(470 195)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-26" rx="17" ry="30" fill="#d6245a" ${o(3)} transform="rotate(${a})"/>`).join("")}<circle r="9" fill="#ffd27a" ${o(3)}/></g>`,
  mango: `<g transform="translate(480 205)"><path d="M0 -36 q44 6 40 48 q-30 28 -64 8 q-14 -40 24 -56z" fill="#ffb02e" ${o()}/><path d="M-4 -22 q22 8 20 34" fill="none" stroke="#ff7a2e" stroke-width="5" stroke-linecap="round"/></g>`,
  cream: `<path d="M325 215 q0 -46 75 -54 q75 8 75 54 q-75 16 -150 0z" fill="${WHITE}" ${o()}/><path d="M360 190 q40 -26 80 0" fill="none" stroke="${INK}" stroke-width="3"/>`,
  cherry: `<g transform="translate(470 200)"><circle r="20" fill="#c4143c" ${o()}/><path d="M0 -20 q20 -40 40 -46" fill="none" stroke="#2fa86b" stroke-width="6" stroke-linecap="round"/></g>`,
};
function glass({ layers = ["#6b3a1f"], ice: hasIce = true, strawColor = "#ff6f91", garnish = null, thick = false, foam = null, y0 = 190, wide = 1 }) {
  const topW = 100 * wide, botW = 70 * wide;
  const shape = `M${400 - topW} ${y0} H${400 + topW} L${400 + botW} 462 Q${400 + botW} 472 ${400 + botW - 14} 472 H${400 - botW + 14} Q${400 - botW} 472 ${400 - botW} 462Z`;
  const liquidTop = y0 + 50, band = (462 - liquidTop) / layers.length;
  return `<defs><clipPath id="gl"><path d="${shape}"/></clipPath></defs>${shadow(150)}
  <path d="${shape}" fill="#fff" fill-opacity=".45"/>
  <g clip-path="url(#gl)">${layers.map((c, i) => `<rect x="280" y="${liquidTop + i * band}" width="240" height="${band + 2}" fill="${c}"/>`).join("")}
  ${foam ? `<rect x="280" y="${liquidTop - 22}" width="240" height="30" fill="${foam}"/>` : ""}
  ${hasIce ? ice([[330, liquidTop + 10, 12], [405, liquidTop - 6, -10], [360, liquidTop + 78, 20], [425, liquidTop + 70, -18], [350, liquidTop + 140, -8]]) : ""}
  ${thick ? `<ellipse cx="400" cy="${liquidTop + 18}" rx="100" ry="8" fill="#fff" opacity=".35"/>` : ""}</g>
  ${strawColor ? straw(strawColor, 445, y0 - 85, 410, 360) : ""}
  <path d="${shape}" fill="none" ${o()}/><path d="M${400 - topW + 22} ${y0 + 26} L${400 - botW + 20} 440" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".7"/>
  ${garnish ? garnishes[garnish] : ""}`;
}
function frozen({ color = "#d9a066", swirl = "#fff", drizzle = null, dome = true }) {
  return `${shadow(150)}${straw("#ffd27a", 440, 90, 415, 300)}
  <path d="M315 260 H485 L463 462 Q462 472 450 472 H350 Q338 472 337 462Z" fill="#fff" fill-opacity=".5" ${o()}/>
  <path d="M322 290 H478 L458 458 H342Z" fill="${color}"/><path d="M335 330 q65 30 130 0 M338 380 q62 28 124 0" fill="none" stroke="${swirl}" stroke-width="8" stroke-linecap="round" opacity=".6"/>
  ${dome ? `<path d="M305 262 q-4 -50 95 -66 q99 16 95 66 q-95 24 -190 0z" fill="${WHITE}" ${o()}/><path d="M340 232 q60 -34 120 0" fill="none" stroke="${INK}" stroke-width="3"/>${drizzle ? `<path d="M340 236 q20 20 40 0 t40 0 t40 0" fill="none" stroke="${drizzle}" stroke-width="7" stroke-linecap="round"/>` : ""}` : ""}
  <path d="M335 305 L352 440" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>`;
}
function colada() {
  const small = (x) => `<path d="M${x - 34} 410 H${x + 34} L${x + 28} 466 H${x - 28}Z" fill="#fff" fill-opacity=".6" ${o(3)}/><path d="M${x - 31} 428 H${x + 31} L${x + 28} 462 H${x - 28}Z" fill="#6b3a1f"/><ellipse cx="${x}" cy="428" rx="31" ry="7" fill="#c98b4a"/>`;
  return `${shadow(250)}
  <path d="M300 130 H500 L480 400 H320Z" fill="#fff" fill-opacity=".45" ${o()}/><path d="M308 200 H492 L478 396 H322Z" fill="#6b3a1f"/><path d="M308 200 H492 L489 232 H311Z" fill="#c98b4a"/>${ice([[335, 250, 10], [410, 235, -12], [352, 320, -6], [425, 312, 16]])}
  <path d="M500 175 q55 4 50 50 q-4 34 -60 30" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
  ${[205, 312, 488, 595].map(small).join("")}${straw("#ffd27a", 430, 70, 400, 260)}`;
}

// ---------- bakery ----------
function cookie({ base = "#d9a066", chip = "#5a2e18", extra = null, n = 2 }) {
  const one = (cx, cy, r, rot) => `<g transform="translate(${cx} ${cy}) rotate(${rot})"><circle r="${r}" fill="${base}" ${o()}/><circle r="${r - 14}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="5" stroke-dasharray="3 12"/>
  ${[[-.45, -.4], [.3, -.5], [.5, .1], [-.2, .15], [.0, .55], [-.55, .35], [.2, -.05]].map(([x, y], i) => extra === "raisin" ? `<ellipse cx="${x * r}" cy="${y * r}" rx="${r * .13}" ry="${r * .09}" fill="#5b2a4d" ${o(2)} transform="rotate(${i * 40})"/>` : extra === "guava" ? (i < 3 ? `<circle cx="${x * r}" cy="${y * r}" r="${r * .15}" fill="#e0467c" ${o(2)}/>` : `<circle cx="${x * r}" cy="${y * r}" r="${r * .07}" fill="#fff3e4"/>`) : `<rect x="${x * r - r * .08}" y="${y * r - r * .08}" width="${r * .18}" height="${r * .15}" rx="3" fill="${chip}" ${o(2)} transform="rotate(${i * 30} ${x * r} ${y * r})"/>`).join("")}</g>`;
  return `${shadow(200)}${n === 2 ? one(340, 392, 98, -10) : ""}${one(n === 2 ? 470 : 400, n === 2 ? 410 : 380, n === 2 ? 108 : 130, 14)}`;
}
function galletas() {
  const g = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-80" y="-34" width="160" height="68" rx="16" fill="#f0c27a" ${o()}/><path d="M-60 -18 H60 M-60 0 H60 M-60 18 H60" stroke="#c98b4a" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/></g>`;
  return `${shadow(210)}${g(380, 420, -6)}${g(430, 350, 8)}`;
}
function donut({ dough = "#e8b36b", glaze = "#ffb3c9", sprinkles = false, filled = null, bite = false, drip = false }) {
  const spr = ["#ffd27a", "#5fd3cf", "#fff", "#ff4f8b"];
  return `${shadow(210)}
  <ellipse cx="400" cy="390" rx="175" ry="90" fill="${dough}" ${o()}/>
  <ellipse cx="400" cy="372" rx="165" ry="82" fill="${glaze}" ${o()}/>${drip ? `<path d="M250 392 q10 30 24 0 q10 38 28 0" fill="${glaze}" ${o(3)}/>` : ""}
  <ellipse cx="400" cy="372" rx="56" ry="26" fill="${CREAM}" ${o()}/>
  <path d="M300 345 q60 -30 130 -22" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".55"/>
  ${sprinkles ? Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = 70 + (i % 5) * 20; const x = 400 + Math.cos(a) * r * 1.45, y = 372 + Math.sin(a) * r * 0.62; return `<rect x="${x - 9}" y="${y - 3}" width="18" height="6" rx="3" fill="${spr[i % 4]}" transform="rotate(${i * 37} ${x} ${y})"/>`; }).join("") : ""}
  ${filled ? `<circle cx="560" cy="395" r="22" fill="${filled}" ${o(3)}/><path d="M575 388 q30 -4 36 12" fill="none" stroke="${filled}" stroke-width="8" stroke-linecap="round"/>` : ""}`;
}
function croissant({ filling = null }) {
  const seg = [[-78, 40, 62], [-50, 52, 78], [-22, 60, 88], [8, 62, 92], [38, 58, 86], [64, 48, 74], [86, 38, 56]];
  const parts = seg.map(([a, rx, ry], i) => {
    const r = 140, rad = (a - 90) * Math.PI / 180;
    const x = 400 + Math.cos(rad) * r, y = 470 + Math.sin(rad) * r * 0.62;
    return `<ellipse cx="${x}" cy="${y - 30}" rx="${rx * 0.62}" ry="${ry * 0.62}" fill="${i % 2 ? "#e8a446" : "#f0b85c"}" ${o()} transform="rotate(${a} ${x} ${y - 30})"/>`;
  }).join("");
  return `${shadow(210)}${parts}${filling ? `<ellipse cx="400" cy="338" rx="58" ry="26" fill="${filling}" ${o(3)}/>` : ""}<path d="M340 330 q60 -40 120 0" fill="none" stroke="#fff" stroke-width="7" opacity=".45" stroke-linecap="round"/>`;
}
function pastelito({ filling = "#e0467c", cheese = false, dx = 0, dy = 0 }) {
  const one = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-100" y="-100" width="200" height="200" rx="26" fill="#f0b85c" ${o()}/>
   <path d="M-100 -30 H100 M-100 30 H100 M-30 -100 V100 M30 -100 V100" stroke="#c98b4a" stroke-width="4" opacity=".6"/>
   <rect x="-64" y="-64" width="128" height="128" rx="18" fill="#f7cf85" ${o(3)}/>
   <rect x="-34" y="-34" width="68" height="68" rx="12" fill="${filling}" ${o(3)}/>${cheese ? `<rect x="-34" y="-34" width="34" height="68" rx="12" fill="#fff3d0" ${o(3)}/>` : ""}
   <path d="M-84 -84 l168 0" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/></g>`;
  return `${shadow(210)}<g transform="translate(${dx} ${dy})">${one(350, 395, -8).replace("translate(350 395)", "translate(350 395) scale(.82)")}${one(450, 385, 6).replace("translate(450 385)", "translate(450 385) scale(.82)")}</g>`;
}
function empanada({ spots = false }) {
  const scallops = Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i / 10) * Math.PI; return `<circle cx="${400 + Math.cos(a) * 170}" cy="${420 + Math.sin(a) * 120 * -1 * -1}" r="14" fill="#e8a446" ${o(3)}/>`; }).join("");
  return `${shadow(220)}<path d="M225 440 Q225 270 400 270 Q575 270 575 440Z" fill="#f0b85c" ${o()}/>
  ${Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = Math.PI * (1 + t); const x = 400 + Math.cos(a + Math.PI) * -175, y = 440 - Math.sin(t * Math.PI) * 0; return ""; }).join("")}
  ${Array.from({ length: 13 }, (_, i) => `<circle cx="${232 + i * 28.5}" cy="440" r="15" fill="#e8a446" ${o(3)}/>`).join("")}
  <path d="M270 400 Q290 310 400 300" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".5"/>
  ${spots ? `<circle cx="470" cy="360" r="9" fill="#b8741f"/><circle cx="520" cy="395" r="7" fill="#b8741f"/><circle cx="430" cy="395" r="6" fill="#b8741f"/>` : ""}`;
}
function muffin({ top = "#e8a446", berries = null }) {
  return `${shadow(160)}<path d="M290 360 H510 L490 470 H310Z" fill="#fff3e4" ${o()}/>${[330, 365, 400, 435, 470].map((x) => `<line x1="${x}" y1="364" x2="${x - 8 + (x - 400) * 0.1}" y2="468" stroke="#e9cfae" stroke-width="5"/>`).join("")}
  <path d="M270 365 Q250 230 400 220 Q550 230 530 365 Q400 395 270 365Z" fill="${top}" ${o()}/><path d="M320 290 q40 -34 100 -14" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".5"/>
  ${berries ? [[340, 310], [420, 296], [470, 330], [380, 345]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${berries}" ${o(3)}/><circle cx="${x}" cy="${y - 3}" r="4" fill="#7ea6e0"/>`).join("") : ""}`;
}
function loaf({ crumb = "#f0c27a" }) {
  return `${shadow(210)}<path d="M240 430 L250 340 Q250 280 330 270 H470 Q550 280 550 340 L560 430Z" fill="#b8741f" ${o()}/><path d="M250 430 H550 L560 440 Q400 462 240 440Z" fill="#8a5a1f" ${o(3)}/>
  <path d="M300 300 q100 -26 200 0" fill="none" stroke="#e8a446" stroke-width="12" stroke-linecap="round"/>
  <g transform="translate(560 400)"><circle r="52" fill="#ffe08a" ${o()}/><circle r="38" fill="#fff3c4"/>${[[-12, -8], [14, 6], [-4, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#6b3a1f"/>`).join("")}</g>`;
}
function flan() {
  return `${shadow(210)}<ellipse cx="400" cy="450" rx="210" ry="30" fill="${WHITE}" ${o()}/><ellipse cx="400" cy="440" rx="150" ry="20" fill="#f6d68a" ${o(3)} opacity=".0"/>
  <path d="M290 440 Q290 300 330 270 Q400 245 470 270 Q510 300 510 440Q400 470 290 440Z" fill="#f6c561" ${o()}/>
  <path d="M330 272 Q400 250 470 272 Q475 300 455 330 Q440 300 425 335 Q410 300 395 322 Q375 296 355 332 Q335 305 330 272Z" fill="#b8631f" ${o(3)}/>
  <path d="M290 440 Q330 480 400 470" fill="none" stroke="#b8631f" stroke-width="10" stroke-linecap="round" opacity=".7"/><path d="M345 360 q-4 40 4 70" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".5"/>`;
}
function dessertCup({ top = "#fffdf9" }) {
  return `${shadow(150)}<path d="M310 240 H490 L470 462 Q468 472 456 472 H344 Q332 472 330 462Z" fill="#fff" fill-opacity=".5" ${o()}/>
  <g clip-path="url(#dc)"><defs><clipPath id="dc"><path d="M310 240 H490 L470 462 Q468 472 456 472 H344 Q332 472 330 462Z"/></clipPath></defs>
  <rect x="300" y="330" width="200" height="50" fill="#f6d68a"/><rect x="300" y="380" width="200" height="40" fill="#fff3d0"/><rect x="300" y="420" width="200" height="60" fill="#f6d68a"/><path d="M300 330 q25 10 50 0 t50 0 t50 0 t50 0" fill="none" stroke="#fff" stroke-width="8" opacity=".6"/></g>
  <path d="M312 256 q-4 -62 88 -76 q92 14 88 76 q-88 26 -176 0z" fill="${top}" ${o()}/><path d="M350 225 q50 -28 100 0" fill="none" stroke="${INK}" stroke-width="3"/><circle cx="400" cy="170" r="12" fill="#c4143c" ${o(3)}/>
  <path d="M345 286 q55 10 110 0" stroke="#b8631f" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" fill="none"/>`;
}
function sandwich({ fillings = ["#e87a8c", "#ffd24a"], bread = "#e8b36b", pickle = false, pork = false, seeds = false, grill = true }) {
  const half = (x, y, r, w) => `<g transform="translate(${x} ${y}) rotate(${r})">
   <path d="M${-w} 0 L${w} 0 L${w - 14} 34 H${-w + 14}Z" fill="${bread}" ${o()}/>
   ${fillings.map((c, i) => `<path d="M${-w + 8 - i * 3} ${-8 - i * 12} H${w - 8 + i * 3} V${-1 - i * 12} Q0 ${6 - i * 12} ${-w + 8 - i * 3} ${-1 - i * 12}Z" fill="${c}" ${o(3)}/>`).join("")}
   ${pork ? `<path d="M${-w + 10} -52 H${w - 10} V-40 H${-w + 10}Z" fill="#a8693a" ${o(3)}/>` : ""}${pickle ? `<rect x="${-w + 30}" y="-66" width="${(w - 30) * 2}" height="10" rx="5" fill="#6dbb58" ${o(3)}/>` : ""}
   <path d="M${-w} 0 L${w} 0 L${w - 4} -18 Q0 -102 ${-w + 4} -18Z" fill="${bread}" ${o()} transform="translate(0 -62)"/>
   ${grill ? Array.from({ length: 4 }, (_, i) => `<line x1="${-w + 40 + i * 44}" y1="-118" x2="${-w + 60 + i * 44}" y2="-90" stroke="#8a5a1f" stroke-width="7" stroke-linecap="round"/>`).join("") : ""}
   ${seeds ? [[-30, -100], [10, -108], [50, -98]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#fff3e4"/>`).join("") : ""}</g>`;
  return `${shadow(230)}${half(345, 455, -2, 150).replace(/^<g transform="translate\(345 455\) rotate\(-2\)">/, '<g transform="translate(345 455) rotate(-2) scale(.8)">')}${half(470, 425, 4, 150).replace(/^<g transform="translate\(470 425\) rotate\(4\)">/, '<g transform="translate(470 425) rotate(4) scale(.8)">')}`;
}
function toast({ topping = "butter", count = 2 }) {
  const slice = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-130" y="-56" width="260" height="112" rx="30" fill="#f0c27a" ${o()}/><rect x="-112" y="-40" width="224" height="80" rx="22" fill="#f7d79a"/>
   ${topping === "avocado" ? `<rect x="-104" y="-36" width="208" height="72" rx="20" fill="#8fcf6a" ${o(3)}/><path d="M-80 -8 q30 -20 60 0 t60 0 t60 0" fill="none" stroke="#5aa845" stroke-width="7" stroke-linecap="round"/>${[-60, 0, 60, 90].map((px) => `<circle cx="${px}" cy="14" r="3" fill="#c4143c"/>`).join("")}` : ""}
   ${topping === "butter" ? `<rect x="-26" y="-20" width="52" height="32" rx="6" fill="#ffe66b" ${o(3)}/>` : ""}
   ${topping === "egg" ? `<path d="M-95 -18 q40 -24 90 -6 t95 8 q10 24 -20 34 q-80 20 -150 -4z" fill="#ffe14a" ${o(3)}/><rect x="10" y="-4" width="80" height="26" rx="8" fill="#ffd24a" ${o(3)}/>` : ""}</g>`;
  return `${shadow(230)}${count === 2 ? slice(400, 430, -4) + slice(420, 355, 3) : slice(400, 400, 0)}`;
}
function bowl({ layers = ["#fff3d0", "#ffb347", "#fffdf9"], top = "berries" }) {
  const toppings = {
    berries: [[350, 255, "#c4143c"], [390, 240, "#3a4cc4"], [430, 250, "#c4143c"], [465, 262, "#3a4cc4"]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="16" fill="${c}" ${o(3)}/>`).join(""),
    fruit: [[345, 258, "#ffb02e"], [392, 242, "#ffe14a"], [440, 250, "#ff8a4a"], [470, 266, "#6dbb58"]].map(([x, y, c]) => `<rect x="${x - 17}" y="${y - 17}" width="34" height="34" rx="9" fill="${c}" ${o(3)}/>`).join(""),
    banana: [[350, 258], [400, 246], [450, 258]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="#ffe08a" ${o(3)}/><circle cx="${x}" cy="${y}" r="7" fill="#fff3c4"/>`).join(""),
  };
  return `${shadow(170)}<path d="M300 250 H500 L482 450 Q480 470 460 470 H340 Q320 470 318 450Z" fill="#fff" fill-opacity=".5" ${o()}/>
  <defs><clipPath id="bw"><path d="M300 250 H500 L482 450 Q480 470 460 470 H340 Q320 470 318 450Z"/></clipPath></defs>
  <g clip-path="url(#bw)">${layers.map((c, i) => `<rect x="290" y="${290 + i * 60}" width="220" height="62" fill="${c}"/>`).join("")}</g>${toppings[top]}
  <path d="M322 280 L338 440" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>`;
}
function plate(inner) { return `${shadow(230)}<ellipse cx="400" cy="440" rx="235" ry="46" fill="${WHITE}" ${o()}/><ellipse cx="400" cy="436" rx="190" ry="32" fill="#fff3e4" ${o(2)}/>${inner}`; }
function tortilla() {
  return plate(`<path d="M270 430 Q270 300 400 290 Q530 300 530 430Q400 470 270 430Z" fill="#ffd24a" ${o()}/><path d="M270 430 Q270 400 400 400 Q530 400 530 430" fill="none" stroke="#f0b85c" stroke-width="10"/>
   ${[[330, 360], [400, 345], [460, 365], [370, 400], [440, 400]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="26" ry="12" fill="#f7e8a0" ${o(3)}/>`).join("")}`);
}
function hashbrowns() { return plate([0, 1].map((i) => `<g transform="translate(${350 + i * 100} ${400 - i * 16}) rotate(${i ? 12 : -10})"><rect x="-70" y="-48" width="140" height="96" rx="22" fill="#f0b85c" ${o()}/>${Array.from({ length: 7 }, (_, k) => `<path d="M${-56 + k * 18} -36 l8 70" stroke="#c98b4a" stroke-width="5" stroke-linecap="round"/>`).join("")}</g>`).join("")); }
function burrito() {
  return plate(`<g transform="translate(400 395) rotate(-8)"><rect x="-150" y="-60" width="300" height="120" rx="58" fill="#f0d29a" ${o()}/><ellipse cx="150" cy="0" rx="26" ry="58" fill="#ffd24a" ${o()}/><circle cx="150" cy="-18" r="14" fill="#ff7a59" ${o(3)}/><circle cx="148" cy="18" r="11" fill="#f0b85c" ${o(3)}/>
   <path d="M-120 -30 q80 -30 190 -6" fill="none" stroke="#fff" stroke-width="8" opacity=".6" stroke-linecap="round"/></g>`);
}
function croquetas() { return plate([[320, 410], [410, 385], [500, 410]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 12 - 12})"><rect x="-32" y="-62" width="64" height="124" rx="30" fill="#d98c2e" ${o()}/><path d="M-14 -40 v70" stroke="#f3b45a" stroke-width="7" stroke-linecap="round"/></g>`).join("")); }
function juiceGlass({ color = "#ffa02e", fruit = "orange", straw: s = true }) {
  return glass({ layers: [color], ice: false, strawColor: s ? "#ffd27a" : null, garnish: fruit, y0: 210, wide: 0.9 });
}
function teaMug({ liquid, color, tag = true }) {
  return `${mug({ liquid, top: "none", color })}<path d="M395 318 q80 -40 150 -18" fill="none" stroke="${INK}" stroke-width="3"/><rect x="535" y="294" width="32" height="38" rx="5" fill="#ffd27a" ${o(3)}/>`;
}

// ---------- item → art ----------
const ART = {
  cortadito: () => cup({ liquid: "#8a4b22", foam: "#f0d3a8", scale: 0.85 }),
  cafecito: () => cup({ liquid: "#6b3a1f", foam: "#e8c593", scale: 0.68 }),
  "cafe-con-leche": () => mug({ liquid: "#c98b4a", color: "#ff6f91", topColor: "#f5dcb8" }),
  "lavender-latte": () => mug({ liquid: "#9b8bd6", color: "#c9b8f5", topColor: "#efe6ff" }),
  "cold-brew": () => glass({ layers: ["#3b2416"], strawColor: "#5fd3cf" }),
  "guava-pastelito": () => pastelito({ filling: "#e0467c", cheese: true }),
  "frozen-caramel-coffee": () => frozen({ color: "#d9a066", drizzle: "#b8631f" }),
  "frozen-mocha": () => frozen({ color: "#8a5a3a", drizzle: "#3b2416" }),
  "frozen-vanilla-creme": () => frozen({ color: "#f7e6c0", drizzle: null }),
  "cheese-pastelito": () => pastelito({ filling: "#fff3d0" }),
  "beef-pastelito": () => pastelito({ filling: "#a8532a" }),
  "butter-croissant": () => croissant({}),
  "chocolate-croissant": () => croissant({ filling: "#5a2e18" }),
  "vegan-banana-bread": () => loaf({}),
  "almond-orange-muffin": () => muffin({ top: "#f0b85c" }),
  "cuban-toast": () => toast({ topping: "butter" }),
  "egg-cheese-cuban": () => toast({ topping: "egg" }),
  "avocado-toast": () => toast({ topping: "avocado", count: 1 }),
  "spanish-tortilla": () => tortilla(),
  "yogurt-parfait": () => bowl({ layers: ["#fffdf9", "#ffb347", "#fffdf9"], top: "berries" }),
  "overnight-oats": () => bowl({ layers: ["#f0dcc0", "#e8c593", "#f0dcc0"], top: "banana" }),
  "tropical-fruit-cup": () => bowl({ layers: ["#ffb02e", "#ff8a4a", "#ffe14a"], top: "fruit" }),
  "ham-croqueta": () => croquetas(),
  "green-tea": () => teaMug({ liquid: "#b8d86a", color: "#5fd3cf" }),
  "black-tea": () => teaMug({ liquid: "#8a3a1f", color: "#ffb3c9" }),
  "mango-tea": () => teaMug({ liquid: "#ff9a2e", color: "#ffd27a" }),
  "bubbly-refresher": () => glass({ layers: ["#ff7a59", "#ffb347", "#ffe08a"], garnish: "orange", strawColor: "#5fd3cf" }),
  "hash-browns": () => hashbrowns(),
  "breakfast-burrito": () => burrito(),
  "grilled-cheese": () => sandwich({ fillings: ["#ffd24a"], seeds: false }),
  empanada: () => empanada({ spots: true }),
  // new
  cappuccino: () => mug({ liquid: "#6b3a1f", color: "#ffb3c9", topColor: "#fffdf9" }),
  latte: () => mug({ liquid: "#8a4b22", color: "#5fd3cf", topColor: "#f5dcb8" }),
  americano: () => cup({ liquid: "#3b2416", scale: 1 }),
  "iced-latte": () => glass({ layers: ["#fff3d0", "#e8c593", "#8a4b22"], strawColor: "#ff6f91" }),
  "iced-cafe-con-leche": () => glass({ layers: ["#f5dcb8", "#c98b4a", "#6b3a1f"], strawColor: "#ffd27a" }),
  "iced-mocha": () => glass({ layers: ["#fffdf9", "#8a5a3a", "#3b2416"], garnish: "cream", strawColor: "#ff6f91" }),
  "iced-caramel-latte": () => glass({ layers: ["#f5dcb8", "#d9a066", "#8a4b22"], strawColor: "#ffd27a", garnish: "cream" }),
  "miami-iced-latte": () => glass({ layers: ["#fff3d0", "#ff8fb4", "#d6245a"], strawColor: "#5fd3cf" }),
  "vietnamese-iced-coffee": () => glass({ layers: ["#4a2a18", "#3b2416", "#fff3d0"], strawColor: "#ff6f91", foam: null }),
  "iced-colada": () => colada(),
  "sweet-cream-cold-brew": () => glass({ layers: ["#3b2416", "#3b2416"], foam: "#fff3d0", strawColor: "#ffb3c9" }),
  "coconut-cream-cold-brew": () => glass({ layers: ["#fff3d0", "#c9a37a", "#3b2416"], strawColor: "#5fd3cf" }),
  "guava-cold-brew-tonic": () => glass({ layers: ["#3b2416", "#d6245a", "#ffb3c9"], garnish: "mint", strawColor: "#ffd27a" }),
  "matcha-latte": () => mug({ liquid: "#7fb34a", color: "#c9f0a0", topColor: "#dff2c0" }),
  "chai-latte": () => mug({ liquid: "#b8742f", color: "#ffd27a", topColor: "#f5dcb8" }),
  "hibiscus-iced-tea": () => glass({ layers: ["#b0123f", "#d6245a"], garnish: "hibiscus", strawColor: "#5fd3cf" }),
  "chamomile-tea": () => teaMug({ liquid: "#ffe08a", color: "#fffdf9" }),
  "guava-lemonade": () => glass({ layers: ["#ff9fbf", "#ffd0dc", "#fff6a8"], garnish: "lemon", strawColor: "#ff4f8b" }),
  "passion-fruit-lemonade": () => glass({ layers: ["#ffb02e", "#ffe14a", "#fff6a8"], garnish: "lemon", strawColor: "#b76bd3" }),
  "mango-refresher": () => glass({ layers: ["#ff8a2e", "#ffb02e", "#ffe08a"], garnish: "mango", strawColor: "#5fd3cf" }),
  "mamey-batido": () => glass({ layers: ["#ff8a5a", "#ffa27a"], ice: false, thick: true, garnish: "cream", strawColor: "#ffd27a" }),
  "mango-smoothie": () => glass({ layers: ["#ffb02e", "#ff9a2e"], ice: false, thick: true, garnish: "mango", strawColor: "#5fd3cf" }),
  "strawberry-banana-smoothie": () => glass({ layers: ["#ffd0dc", "#ff8fb4"], ice: false, thick: true, garnish: "strawberry", strawColor: "#ffd27a" }),
  "papaya-batido": () => glass({ layers: ["#ff9a5a", "#ffb87a"], ice: false, thick: true, garnish: "orange", strawColor: "#ff4f8b" }),
  "fresh-orange-juice": () => juiceGlass({ color: "#ffa02e", fruit: "orange" }),
  "carrot-orange-juice": () => juiceGlass({ color: "#ff7a2e", fruit: "orange" }),
  "hot-chocolate": () => mug({ liquid: "#4a2a18", top: "whip", color: "#c4365d" }),
  "cuban-chocolate": () => mug({ liquid: "#3b2416", top: "foam", art: false, color: "#ffd27a", topColor: "#8a5a3a" }),
  "kids-hot-chocolate": () => mug({ liquid: "#4a2a18", top: "marsh", color: "#5fd3cf" }),
  "kids-chocolate-milk": () => glass({ layers: ["#8a5a3a", "#6b3a1f"], ice: false, strawColor: "#ff6f91", wide: 0.85 }),
  "kids-steamer": () => mug({ liquid: "#fff3d0", top: "foam", art: false, color: "#ffb3c9", topColor: "#fffdf9" }),
  "kids-apple-juice": () => juiceGlass({ color: "#f0c24a", fruit: null, s: false }),
  "guava-only-pastelito": () => pastelito({ filling: "#e0467c" }),
  "coconut-pastelito": () => pastelito({ filling: "#fffdf9" }),
  "ham-cheese-croissant": () => croissant({ filling: "#ffd24a" }),
  "blueberry-muffin": () => muffin({ top: "#c98b4a", berries: "#3a4cc4" }),
  "chocolate-chip-cookie": () => cookie({}),
  "oatmeal-raisin-cookie": () => cookie({ base: "#d9a85c", extra: "raisin" }),
  "guava-cream-cheese-cookie": () => cookie({ base: "#e8c593", extra: "guava" }),
  "galletas-cubanas": () => galletas(),
  "glazed-donut": () => donut({ glaze: "#fff3d0", drip: true }),
  "guava-filled-donut": () => donut({ glaze: "#fff3d0", filled: "#e0467c" }),
  "dulce-de-leche-donut": () => donut({ glaze: "#d9a066", filled: "#b8631f", drip: true }),
  "chocolate-donut": () => donut({ glaze: "#5a2e18", sprinkles: true }),
  flan: () => flan(),
  "tres-leches-cup": () => dessertCup({}),
  "cuban-sandwich": () => sandwich({ fillings: ["#ffd24a", "#e87a8c"], pork: true, pickle: true }),
  medianoche: () => sandwich({ fillings: ["#ffd24a", "#e87a8c"], pork: true, pickle: true, bread: "#f5cf6a", seeds: false }),
  "bikini-sandwich": () => sandwich({ fillings: ["#ffd24a", "#e87a8c"], bread: "#f0d29a" }),
};

const svgWrap = (title, desc, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-labelledby="t d"><title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>${body}</svg>\n`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
mkdirSync(`${root}public/images/menu`, { recursive: true });
mkdirSync(`${root}public/demo`, { recursive: true });

let n = 0;
// ---------- Phase 5b: the bigger menu (original drawings in the same style) ----------
const wedge = (fill, top, { layers = null, label = null } = {}) => `${shadow(210)}<path d="M250 440 L520 440 L520 360 Q420 300 250 330Z" fill="${fill}" ${o()}/><path d="M250 330 Q420 300 520 360 L520 380 Q420 330 250 352Z" fill="${top}" ${o(3)}/>${layers ? `<path d="M250 392 H520" stroke="${layers}" stroke-width="12"/>` : ""}<path d="M280 350 q70 -22 150 -6" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".5"/>${label ?? ""}`;
const wrapArt = ({ fill = "#6dbb58", tortilla = "#f0d29a" } = {}) => plate(`<g transform="translate(400 395) rotate(-6)"><rect x="-140" y="-56" width="280" height="112" rx="52" fill="${tortilla}" ${o()}/><ellipse cx="140" cy="0" rx="24" ry="56" fill="${fill}" ${o()}/>${[[-20, 4], [20, -14], [128, -16], [130, 18]].map(([x, y], i) => `<circle cx="${x + (x > 100 ? 0 : 0)}" cy="${y}" r="${x > 100 ? 10 : 0}" fill="${["#ff7a59", "#ffd24a"][i % 2]}" ${o(2)}/>`).join("")}<path d="M-110 -26 q80 -28 180 -4" fill="none" stroke="#fff" stroke-width="8" opacity=".6" stroke-linecap="round"/><path d="M-30 -56 L-30 56" stroke="${INK}" stroke-width="3" opacity=".5"/></g>`);
const saladArt = () => plate(`<path d="M270 420 Q270 310 400 300 Q530 310 530 420 Q400 460 270 420Z" fill="#6dbb58" ${o()}/>${[[330, 360, "#c4143c"], [400, 345, "#ff7a59"], [455, 365, "#ffd24a"], [370, 392, "#c4143c"], [440, 395, "#8fcf6a"]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="20" fill="${c}" ${o(3)}/>`).join("")}<path d="M300 330 q50 -30 110 -18" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".5"/>`);
const soupArt = () => `${shadow(200)}${steam(400, 300)}<path d="M270 330 H530 Q530 450 400 460 Q270 450 270 330Z" fill="${WHITE}" ${o()}/><ellipse cx="400" cy="330" rx="130" ry="26" fill="#3b2416" ${o()}/>${[[360, 326], [410, 334], [450, 324]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#5a3a22"/>`).join("")}<path d="M270 330 H530" stroke="${INK}" stroke-width="4"/><path d="M300 392 q100 30 200 0" fill="none" stroke="#ff4f8b" stroke-width="7" stroke-linecap="round"/>`;
const bagelArt = () => `${shadow(210)}<ellipse cx="400" cy="400" rx="170" ry="84" fill="#e8b36b" ${o()}/><ellipse cx="400" cy="384" rx="160" ry="76" fill="#f0c27a" ${o(3)}/><ellipse cx="400" cy="384" rx="52" ry="24" fill="${CREAM}" ${o()}/>${[[300, 360], [350, 330], [450, 332], [500, 362]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3" fill="#fff3e4"/>`).join("")}<path d="M480 430 q60 -10 90 10 q10 30 -40 30 q-50 -4 -50 -40Z" fill="#fffdf9" ${o(3)}/>`;
const rollArt = () => `${shadow(200)}<ellipse cx="400" cy="420" rx="160" ry="50" fill="${WHITE}" ${o()}/><circle cx="400" cy="380" r="120" fill="#e8b36b" ${o()}/>${[100, 78, 56, 34].map((r, i) => `<circle cx="400" cy="380" r="${r}" fill="none" stroke="${i % 2 ? "#a8531f" : "#c98b4a"}" stroke-width="12"/>`).join("")}<path d="M300 330 q40 -40 110 -44 q60 0 90 36 q-60 -16 -200 8Z" fill="#fffdf9" ${o(3)} opacity=".9"/>`;
const brownieArt = () => `${shadow(200)}${[[350, 410, -6], [455, 380, 5]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-86" y="-60" width="172" height="120" rx="14" fill="#4a2a18" ${o()}/><rect x="-86" y="-60" width="172" height="34" rx="14" fill="#6b3a1f" ${o(3)}/><circle cx="-40" cy="-6" r="10" fill="#8a5a3a"/><circle cx="30" cy="10" r="9" fill="#8a5a3a"/></g>`).join("")}`;
const waterArt = ({ fizz = false } = {}) => `${shadow(150)}<path d="M330 200 H470 L455 460 Q452 474 438 474 H362 Q348 474 345 460Z" fill="#cfeff2" fill-opacity=".7" ${o()}/><path d="M334 290 H466 L455 460 Q452 474 438 474 H362 Q348 474 345 460Z" fill="#8fdde6" fill-opacity=".75"/>${fizz ? [[380, 380], [420, 340], [400, 420], [440, 400], [370, 330]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" ${o(2)}/>`).join("") : ""}<path d="M346 230 l8 200" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".7"/>`;
const affogatoArt = () => `${shadow(170)}<path d="M320 300 H480 Q480 450 400 458 Q320 450 320 300Z" fill="#fff" fill-opacity=".5" ${o()}/><path d="M322 340 H478 Q476 440 400 450 Q324 440 322 340Z" fill="#3b2416"/><circle cx="400" cy="300" r="62" fill="#fff3d0" ${o()}/><path d="M360 285 q30 -20 70 -6" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/><path d="M380 330 q20 26 40 0" fill="none" stroke="#6b3a1f" stroke-width="9" stroke-linecap="round"/>`;
Object.assign(ART, {
  "breakfast-sandwich": () => sandwich({ fillings: ["#ffe14a", "#ffd24a"], bread: "#f0c27a" }),
  "bagel-cream-cheese": () => bagelArt(),
  "quiche-slice": () => wedge("#ffe08a", "#e8b36b", { layers: "#6dbb58" }),
  "oatmeal-bowl": () => bowl({ layers: ["#f0dcc0", "#e8c593", "#f0dcc0"], top: "fruit" }),
  "acai-bowl": () => bowl({ layers: ["#7a2a6a", "#a8449a", "#7a2a6a"], top: "banana" }),
  "turkey-wrap": () => wrapArt({ fill: "#f0b8a0" }),
  "veggie-hummus-wrap": () => wrapArt({ fill: "#8fcf6a" }),
  "garden-salad": () => saladArt(),
  "soup-of-the-day": () => soupArt(),
  "chicken-salad-sandwich": () => sandwich({ fillings: ["#fff3d0", "#8fcf6a"], bread: "#f0c27a", grill: false }),
  "banana-nut-muffin": () => muffin({ top: "#d9a066" }),
  "blueberry-scone": () => wedge("#f0b85c", "#e8a446"),
  "cinnamon-roll": () => rollArt(),
  brownie: () => brownieArt(),
  "cheesecake-slice": () => wedge("#fff3d0", "#e0467c", { layers: "#c98b4a" }),
  "snickerdoodle-cookie": () => cookie({ base: "#e8b36b", chip: "#c98b4a", n: 2 }),
  "double-chocolate-cookie": () => cookie({ base: "#6b3a1f", chip: "#fff3e4", n: 2 }),
  "cinnamon-sugar-donut": () => donut({ dough: "#e8b36b", glaze: "#d9a066", sprinkles: false }),
  espresso: () => cup({ liquid: "#3b2416", foam: "#c98b4a", scale: 0.6 }),
  "flat-white": () => mug({ liquid: "#c98b4a", color: "#ffd27a", topColor: "#f5dcb8" }),
  mocha: () => mug({ liquid: "#5a2e18", color: "#ff6f91", topColor: "#f5dcb8" }),
  macchiato: () => cup({ liquid: "#6b3a1f", foam: "#fffdf9", scale: 0.7 }),
  "earl-grey-tea": () => teaMug({ liquid: "#b8741f", color: "#9b8bd6" }),
  "peach-iced-tea": () => glass({ layers: ["#ffb36b", "#ff9a5a"], garnish: "orange", strawColor: "#ff6f91" }),
  "mocha-cold-brew": () => glass({ layers: ["#fff3d0", "#8a5a3a", "#3b2416"], strawColor: "#5fd3cf" }),
  "caramel-cold-brew": () => glass({ layers: ["#fff3d0", "#d9a066", "#3b2416"], strawColor: "#ffd27a" }),
  affogato: () => affogatoArt(),
  babyccino: () => cup({ liquid: "#fffdf9", foam: "#6b3a1f", scale: 0.6 }),
  "sparkling-water": () => waterArt({ fizz: true }),
  "still-water": () => waterArt(),
  "pineapple-coconut-smoothie": () => frozen({ color: "#ffe14a", swirl: "#fff", drizzle: null }),
  "strawberry-lemonade": () => glass({ layers: ["#ff7aa8", "#ffe08a"], garnish: "orange", strawColor: "#5fd3cf" }),
  "kiwi-strawberry-refresher": () => glass({ layers: ["#ff7aa8", "#8fcf6a", "#d9f09a"], garnish: "orange", strawColor: "#ff6f91" }),
});

const missing = [];
for (const it of menu.items) {
  const art = ART[it.id];
  if (!art) { missing.push(it.id); continue; }
  writeFileSync(`${root}public/images/menu/${it.id}.svg`, svgWrap(`Illustration: ${it.name.en}`, `Original Hot Miami drawing of ${it.name.en}. Illustration, real photo coming.`, backdrop(it.categoryId, { skyline: !["frozen", "juices"].includes(it.categoryId) }) + `<g transform="translate(400 470) scale(1.2) translate(-400 -470)">${art()}</g>`));
  n++;
}
if (missing.length) { console.error("No art for:", missing.join(", ")); process.exit(1); }

// ---------- site scenes (replace the old placeholders with Hot Miami art; same file names) ----------
const scene = (name, title, body, key = "espresso", bd = {}) => writeFileSync(`${root}public/images/placeholders/${name}.svg`, svgWrap(`Illustration: ${title}`, `Original Hot Miami drawing: ${title}. Illustration, real photo coming.`, backdrop(key, bd) + body));
scene("hero", "a cortadito at sunset on Miami Beach", `${palm(150, 70, 1.05)}${palm(650, 90, 0.95, -1)}<g transform="translate(120 -190)">${cup({ liquid: "#8a4b22", foam: "#f0d3a8", scale: 0.95 })}</g>`, "espresso", { palms: false });
scene("item", "a cafecito and a guava pastelito", `${cup({ liquid: "#6b3a1f", foam: "#e8c593", scale: 0.62, dx: -170 })}${pastelito({ filling: "#e0467c", cheese: true, dx: 130, dy: 10 })}`, "pastries");
scene("storefront", "the café storefront with a striped awning", `<g transform="translate(130 170)"><rect x="0" y="40" width="540" height="270" rx="10" fill="#fffdf9" ${o()}/><rect x="0" y="0" width="540" height="64" fill="#ff4f8b" ${o()}/>${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 60}" y="0" width="30" height="64" fill="#fff3e4"/>`).join("")}<path d="M0 64 q15 24 30 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0z" fill="#fff3e4" ${o(3)}/><rect x="40" y="110" width="200" height="150" fill="#5fd3cf" ${o()}/><rect x="300" y="100" width="90" height="210" fill="#3b2416" ${o()}/><circle cx="372" cy="205" r="6" fill="#ffd27a"/><rect x="420" y="110" width="90" height="100" fill="#5fd3cf" ${o()}/><g transform="translate(140 185) scale(.28)">${cup({ liquid: "#6b3a1f" })}</g></g>`, "espresso", { skyline: false });
scene("story", "three friends sharing cafecitos", `${[-170, 0, 170].map((dx) => cup({ liquid: "#6b3a1f", foam: "#e8c593", scale: 0.55, dx })).join("")}<g fill="#ffd27a" ${o(3)}><path d="M400 130 l10 24 l26 2 l-20 17 l7 26 l-23 -14 l-23 14 l7 -26 l-20 -17 l26 -2z"/></g>`, "chocolate");
scene("catering", "a colada with small cups for an office", colada(), "iced-coffee");
scene("club", "a stamp card and a cafecito", `<g transform="translate(230 200) rotate(-6)"><rect width="340" height="210" rx="22" fill="#fffdf9" ${o()}/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${52 + (i % 5) * 58}" cy="${78 + Math.floor(i / 5) * 62}" r="22" fill="${i < 4 ? "#ff4f8b" : "none"}" stroke="${INK}" stroke-width="3" ${i >= 4 ? 'stroke-dasharray="6 6"' : ""}/>`).join("")}</g>${cup({ liquid: "#6b3a1f", foam: "#e8c593", scale: 0.55, dx: 170 })}`, "cookies");

// Sample menu photo for the photo-to-menu demo (an original illustrated chalkboard; text is part of the drawing).
const rows = [["Cortadito", "3.75"], ["Cafe con leche", "4.75"], ["Guava pastelito", "2.75"], ["Oat milk latte", "5.75"], ["Empanada", "3.50"], ["Flan", "4.50"]];
writeFileSync(`${root}public/demo/sample-menu-photo.svg`, svgWrap("Illustration: a sample chalkboard menu", "Original illustration of a chalkboard menu used only by the photo import demo. Not a real shop.",
  `<rect width="800" height="600" fill="#c9a37a"/><rect x="40" y="30" width="720" height="540" rx="18" fill="#2b3a35" ${o(10)}/><text x="400" y="100" text-anchor="middle" font-family="Georgia, serif" font-size="46" fill="#fff3e4">SAMPLE CAFE MENU</text><path d="M120 120 H680" stroke="#ffd27a" stroke-width="3" stroke-dasharray="4 8"/>
   ${rows.map(([a, p], i) => `<text x="130" y="${190 + i * 58}" font-family="Georgia, serif" font-size="34" fill="#fff3e4">${a}</text><text x="670" y="${190 + i * 58}" text-anchor="end" font-family="Georgia, serif" font-size="34" fill="#ffd27a">$${p}</text>`).join("")}
   <text x="400" y="548" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#ffb3c9">Illustration for the demo only</text>`));
console.log(`${n} item illustrations + 6 scenes + sample menu photo`);
