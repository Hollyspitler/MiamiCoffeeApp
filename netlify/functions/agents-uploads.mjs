// POST /api/agents/uploads (staff) raw image bytes, headers X-Image-Width / X-Image-Height → { upload }
// GET  /api/agents/uploads/:id (staff) → the image, for the review card's photo preview.
// JPEG, PNG, WebP or AVIF (sniffed from the bytes), 2 MB max. Kept 24 h.
import { randomUUID } from "node:crypto";
import { json, error, methodNotAllowed, handle, SECURITY_HEADERS } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { saveUpload, getUploadMeta, getUploadBytes } from "./_lib/uploads.mjs";
import { MAX_IMAGE_BYTES } from "./_lib/operations.mjs";

export default handle("agents-uploads", async (req) => {
  const { session, setCookie } = requireSession(req);
  if (req.method === "GET") {
    const id = new URL(req.url).pathname.split("/").pop();
    const meta = await getUploadMeta(id);
    const bytes = meta && (await getUploadBytes(id));
    if (!bytes) return error(404, "not found");
    return new Response(bytes, { headers: { "Content-Type": meta.type, "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'", ...SECURITY_HEADERS } });
  }
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_IMAGE_BYTES) return error(413, "Photos must be 2 MB or smaller.");
  const buf = await req.arrayBuffer();
  const r = await saveUpload(randomUUID(), buf, {
    width: req.headers.get("x-image-width"), height: req.headers.get("x-image-height"), by: session.name,
  });
  if (r.error) return error(400, r.error);
  console.log(`[agents-uploads] upload=${r.upload.id} type=${r.upload.type} bytes=${r.upload.bytes}`);
  return json({ upload: { id: r.upload.id, type: r.upload.type, bytes: r.upload.bytes, width: r.upload.width, height: r.upload.height } }, { headers: { "Set-Cookie": setCookie } });
});

export const config = { path: ["/api/agents/uploads", "/api/agents/uploads/:id"] };
