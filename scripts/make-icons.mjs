// Draw the app icons as PNGs (no image libraries): a cream coffee cup with guava-pink steam on
// espresso brown. Run once: npm run icons. Output: public/icons/*.png
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const BG = [0x3b, 0x24, 0x16], CUP = [0xff, 0xf8, 0xf0], STEAM = [0xf2, 0x8b, 0x8b];

function inside(x, y) {
  // cup body (trapezoid)
  if (y >= 0.42 && y <= 0.72) {
    const t = (y - 0.42) / 0.3, l = 0.27 + 0.05 * t, r = 0.67 - 0.05 * t;
    if (x >= l && x <= r) return CUP;
  }
  // handle: right half of a ring
  const hx = x - 0.665, hy = y - 0.54, d = Math.hypot(hx, hy);
  if (hx > 0 && d <= 0.1 && d >= 0.055) return CUP;
  // saucer
  if (((x - 0.47) / 0.28) ** 2 + ((y - 0.765) / 0.035) ** 2 <= 1) return CUP;
  // steam
  for (const cx of [0.4, 0.53]) {
    if (y >= 0.17 && y <= 0.37 && Math.abs(x - (cx + 0.03 * Math.sin((y - 0.17) * 30))) <= 0.018) return STEAM;
  }
  return null;
}

function draw(size, scale = 1) {
  const ss = 4, rows = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const x = ((px + (sx + 0.5) / ss) / size - 0.5) / scale + 0.5;
        const y = ((py + (sy + 0.5) / ss) / size - 0.5) / scale + 0.5 + 0.02;
        const c = inside(x, y) ?? BG;
        acc = acc.map((v, i) => v + c[i]);
      }
      acc.forEach((v, i) => { row[1 + px * 3 + i] = Math.round(v / (ss * ss)); });
    }
    rows.push(row);
  }
  return png(size, size, Buffer.concat(rows));
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}
function png(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("icon-192.png", out), draw(192));
writeFileSync(new URL("icon-512.png", out), draw(512));
writeFileSync(new URL("maskable-512.png", out), draw(512, 0.78)); // keep the cup inside the 80% safe zone
writeFileSync(new URL("apple-touch-icon.png", out), draw(180));
console.log("icons written to public/icons/");
