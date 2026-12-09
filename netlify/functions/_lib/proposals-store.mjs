// Pending proposals live in Blobs (proposals/<id>) so the owner can approve one that a staff member
// started on another phone. The record keeps the HMAC signature; Approve re-verifies it, so a record
// changed in storage can't be committed.
import { store } from "./stores.mjs";

export async function saveProposal({ proposal, sig, review }) {
  await store("proposals").setJSON(proposal.id, { proposal, sig, review, status: "pending" });
}

export async function getProposal(id) {
  if (!/^[a-f0-9-]{36}$/.test(String(id))) return null;
  return store("proposals").get(id, { type: "json" });
}

export async function updateProposal(id, patch) {
  const rec = await getProposal(id);
  if (!rec) return null;
  const next = { ...rec, ...patch };
  await store("proposals").setJSON(id, next);
  return next;
}

// What the console sees: review data, never raw file bytes.
export function proposalView(rec, now = Date.now()) {
  const p = rec.proposal;
  return {
    id: p.id, agent: p.agent, requestedBy: p.requestedBy, summary: p.summary, menuVersion: p.menuVersion,
    created: p.created, exp: p.exp, expired: now > p.exp, status: rec.status, commitSha: rec.commitSha ?? null,
    approvedAt: rec.approvedAt ?? null, review: rec.review, files: p.files.map((f) => f.path),
  };
}

export async function listProposals(now = Date.now()) {
  const s = store("proposals");
  const { blobs } = await s.list();
  const out = [];
  for (const b of blobs) {
    const rec = await s.get(b.key, { type: "json" });
    if (!rec) continue;
    // Keep a day of history; drop older records.
    if (now - rec.proposal.created > 24 * 3600e3) { await s.delete(b.key); continue; }
    out.push(proposalView(rec, now));
  }
  return out.sort((a, b) => b.created - a.created);
}
