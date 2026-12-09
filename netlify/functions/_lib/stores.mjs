// Netlify Blobs stores, with an in-memory stand-in for tests and the local dev server.
// Stores: availability (sold out today), proposals, uploads (photos), jobs, fdc (USDA cache).
import { getStore } from "@netlify/blobs";

let factory = (name) => getStore({ name, consistency: "strong" });

export const store = (name) => factory(name);

export function useMemoryStores() {
  const all = new Map();
  factory = (name) => {
    if (!all.has(name)) all.set(name, new Map());
    const m = all.get(name);
    return {
      async get(key, opts = {}) {
        if (!m.has(key)) return null;
        const { data } = m.get(key);
        if (opts.type === "json") return JSON.parse(Buffer.from(data).toString());
        if (opts.type === "arrayBuffer") return Uint8Array.from(data).buffer;
        return Buffer.from(data).toString();
      },
      async getWithMetadata(key, opts = {}) {
        if (!m.has(key)) return null;
        return { data: await this.get(key, opts), metadata: m.get(key).metadata ?? {} };
      },
      async getMetadata(key) {
        return m.has(key) ? { metadata: m.get(key).metadata ?? {} } : null;
      },
      async set(key, value, { metadata } = {}) {
        const data = typeof value === "string" ? Buffer.from(value) : Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value);
        m.set(key, { data, metadata });
      },
      async setJSON(key, value, { metadata } = {}) {
        m.set(key, { data: Buffer.from(JSON.stringify(value)), metadata });
      },
      async delete(key) { m.delete(key); },
      async list({ prefix = "" } = {}) {
        return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, etag: "" })) };
      },
    };
  };
  return all;
}
