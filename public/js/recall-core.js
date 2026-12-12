// Recall alerts: pure logic. A saved item's allergen data is compared with the copy stored on this device the last time the app looked.
// Only ADDITIONS alert (something the item, or one of its options, now contains or may contain). Nothing here touches the network,
// and the saved list and the snapshots live only in the customer's own storage.
import { itemHas, itemMay, groupsById } from "./menu-core.js";

const uniq = (a) => [...new Set(a)];
// What one item says today: its own contains / may-contain lists and, for each option it offers, the option's lists.
export function snapshotItem(menu, item) {
  const groups = groupsById(menu), options = {};
  for (const gid of item.modifierGroupIds ?? []) for (const o of groups.get(gid)?.options ?? []) {
    const c = itemHas(o), m = itemMay(o);
    if (c.length || m.length) options[`${gid}/${o.id}`] = { contains: uniq(c).sort(), may: uniq(m).sort() };
  }
  return { contains: uniq(itemHas(item)).sort(), may: uniq(itemMay(item)).sort(), options };
}
export function snapshotSaved(menu, ids) {
  const out = {};
  for (const id of ids) { const it = menu.items.find((i) => i.id === id); if (it) out[id] = snapshotItem(menu, it); }
  return out;
}
// prev: snapshot map from the device; returns the new additions, one entry per (item, what changed).
//   { itemId, kind: "contains" | "may" | "optionContains" | "optionMay", allergens: [...], optionId?, groupId? }
export function diffSaved(prev, menu, ids) {
  const out = [];
  for (const id of ids) {
    const it = menu.items.find((i) => i.id === id), old = prev?.[id];
    if (!it || !old) continue; // no baseline yet (just saved) or item gone: nothing to compare
    const now = snapshotItem(menu, it);
    // A contains that was a may-contain is still news ("may contain" became "contains").
    const nc = now.contains.filter((a) => !old.contains.includes(a));
    if (nc.length) out.push({ itemId: id, kind: "contains", allergens: nc });
    const nm = now.may.filter((a) => !old.may.includes(a) && !old.contains.includes(a) && !now.contains.includes(a));
    if (nm.length) out.push({ itemId: id, kind: "may", allergens: nm });
    for (const [key, o] of Object.entries(now.options)) {
      const was = old.options[key] ?? { contains: [], may: [] };
      const [groupId, optionId] = key.split("/");
      const oc = o.contains.filter((a) => !was.contains.includes(a) && !now.contains.includes(a));
      if (oc.length) out.push({ itemId: id, kind: "optionContains", allergens: oc, groupId, optionId });
      const om = o.may.filter((a) => !was.may.includes(a) && !was.contains.includes(a) && !o.contains.includes(a) && !now.may.includes(a) && !now.contains.includes(a));
      if (om.length) out.push({ itemId: id, kind: "optionMay", allergens: om, groupId, optionId });
    }
  }
  return out;
}

// ---------- device storage (storage = window.localStorage, or any object with getItem/setItem/removeItem) ----------
const K = { saved: "recallSaved", snaps: "recallSnaps", pending: "recallPending", notify: "recallNotify" };
const read = (st, k, d) => { try { const v = JSON.parse(st.getItem(k) ?? "null"); return v ?? d; } catch { return d; } };
export const savedIds = (st) => read(st, K.saved, []).filter((x) => typeof x === "string").slice(0, 200);
export const pendingAlerts = (st) => read(st, K.pending, []);
export const clearPending = (st) => st.removeItem(K.pending);
export const notifyOn = (st) => st.getItem(K.notify) === "1";
export const setNotifyOn = (st, on) => (on ? st.setItem(K.notify, "1") : st.removeItem(K.notify));
export function toggleSaved(st, menu, id) {
  const ids = savedIds(st), snaps = read(st, K.snaps, {});
  if (ids.includes(id)) { st.setItem(K.saved, JSON.stringify(ids.filter((x) => x !== id))); delete snaps[id]; st.setItem(K.snaps, JSON.stringify(snaps)); return false; }
  const it = menu.items.find((i) => i.id === id);
  st.setItem(K.saved, JSON.stringify([...ids, id]));
  if (it) { snaps[id] = snapshotItem(menu, it); st.setItem(K.snaps, JSON.stringify(snaps)); }
  return true;
}
// Compare the saved items with the menu now loaded, store the new baseline, and keep any alerts until the customer dismisses them.
export function checkRecall(st, menu) {
  const ids = savedIds(st), prev = read(st, K.snaps, {});
  const fresh = diffSaved(prev, menu, ids);
  st.setItem(K.snaps, JSON.stringify({ ...prev, ...snapshotSaved(menu, ids) }));
  if (fresh.length) st.setItem(K.pending, JSON.stringify([...pendingAlerts(st), ...fresh].slice(-30)));
  return fresh;
}
