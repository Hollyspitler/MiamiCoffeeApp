// Staff photo uploads for add_image. Stored in Blobs (uploads/<id>) for 24 h; the commit reads
// the bytes from here and checks their sha256 against the signed proposal.
import { createHash } from "node:crypto";
import { store } from "./stores.mjs";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "./operations.mjs";

export const UPLOAD_TTL_MS = 24 * 3600e3;

// Trust the bytes, not the Content-Type header.
export function sniffImage(buf) {
  const b = new Uint8Array(buf);
  const ascii = (s, e) => String.fromCharCode(...b.slice(s, e));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 8) === "ftyp" && /avi[fs]/.test(ascii(8, 12))) return "image/avif";
  return null;
}

export async function saveUpload(id, buf, { width, height, by }) {
  const bytes = buf.byteLength;
  if (bytes > MAX_IMAGE_BYTES) return { error: "Photos must be 2 MB or smaller." };
  const type = sniffImage(buf);
  if (!type || !IMAGE_TYPES[type]) return { error: "Photos must be JPEG, PNG, WebP or AVIF." };
  const sha256 = createHash("sha256").update(new Uint8Array(buf)).digest("hex");
  const meta = { type, bytes, sha256, width: clampDim(width), height: clampDim(height), by, at: Date.now() };
  await store("uploads").set(id, buf, { metadata: meta });
  return { upload: { id, ...meta } };
}

const clampDim = (n) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v > 0 && v < 20000 ? v : 1200; };

export async function getUploadMeta(id) {
  if (!/^[a-f0-9-]{36}$/.test(String(id))) return null;
  const r = await store("uploads").getMetadata(id);
  if (!r) return null;
  const meta = r.metadata ?? {};
  if (Date.now() - Number(meta.at ?? 0) > UPLOAD_TTL_MS) return null;
  return meta;
}

export async function getUploadBytes(id) {
  const data = await store("uploads").get(id, { type: "arrayBuffer" });
  return data ? Buffer.from(data) : null;
}
