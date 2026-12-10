// Shared, side-effect-free logic for the customer site pages (no DOM, no network): opening hours in
// Miami time, today's special, the MenuGuard savings calculator and placeholder checks. Unit-tested.
import { SHOP_TZ, shopDay, itemState, allergyCheck } from "./menu-core.js";

export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// Wall-clock parts in the shop's time zone (America/New_York covers Miami), whatever the phone's zone.
export function shopClock(now = new Date(), tz = SHOP_TZ) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { day: parts.weekday.toLowerCase().slice(0, 3), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

// { open, closesAt?: "15:00", opensAt?: "06:00", opensDay?: "mon" } from site.hours, e.g. { mon: [["06:00","15:00"]] }.
export function openStatus(hours, now = new Date(), tz = SHOP_TZ) {
  const { day, minutes } = shopClock(now, tz);
  for (const [from, to] of hours?.[day] ?? []) {
    if (minutes >= toMin(from) && minutes < toMin(to)) return { open: true, closesAt: to };
  }
  const later = (hours?.[day] ?? []).map(([from]) => from).filter((from) => toMin(from) > minutes).sort();
  if (later.length) return { open: false, opensAt: later[0], opensDay: day };
  const start = DAYS.indexOf(day);
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(start + i) % 7];
    const first = (hours?.[d] ?? []).map(([from]) => from).sort()[0];
    if (first) return { open: false, opensAt: first, opensDay: d };
  }
  return { open: false };
}

// "6:00 a.m." style, used on the Visit page.
export function formatTime(hhmm, lang = "en") {
  const [h, m] = hhmm.split(":").map(Number);
  if (lang === "es" || lang === "ht") return `${h}:${String(m).padStart(2, "0")}`;
  const suffix = h < 12 ? "a.m." : "p.m.";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}

// Today's special: one featured item, rotating by the shop's calendar day. In Allergy Safe Mode it skips
// items whose recipe has one of the customer's allergens. Returns null if nothing fits.
export function todaysSpecial(menu, { live = {}, avoid = [], now = new Date() } = {}) {
  const pool = menu.items.filter((it) => (it.tags ?? []).includes("featured") && itemState(it, live, now) === "available"
    && allergyCheck(menu, it, avoid).status !== "contains");
  if (!pool.length) return null;
  const day = Math.floor(Date.parse(`${shopDay(now)}T00:00:00Z`) / 86_400_000);
  return pool[day % pool.length];
}

// MenuGuard savings calculator. perItemLow/High are the café's own quotes (no published figure is assumed).
export function savings({ items, perItemLow, perItemHigh, monthly = 49 }) {
  const n = Math.max(0, Math.floor(Number(items) || 0));
  const lo = Math.max(0, Number(perItemLow) || 0), hi = Math.max(lo, Number(perItemHigh) || 0);
  return { items: n, oneTimeLow: n * lo, oneTimeHigh: n * hi, monthly, yearly: monthly * 12 };
}

// Every placeholder the owner still has to fill, from data/site.json and the menu.
export function placeholders(site, menu) {
  const out = [];
  if (!site.orderUrl) out.push("orderUrl");
  if (!site.address) out.push("address");
  if (!site.phone) out.push("phone");
  if (!site.hoursConfirmed) out.push("hours");
  if (!site.ownerStory) out.push("ownerStory");
  if (!site.cateringEmail) out.push("cateringEmail");
  if (!site.clubEmail) out.push("clubEmail");
  if (!site.menuguard?.salesEmail) out.push("menuguard.salesEmail");
  const unreviewed = menu ? menu.items.filter((it) => !it.allergensReviewed).length : 0;
  if (unreviewed) out.push(`allergensReviewed (${unreviewed} items)`);
  return out;
}

// A maps link from a confirmed address only. Without an address there is no link (never a guess).
export function mapsLink(site) {
  if (site.mapUrl) return site.mapUrl;
  const a = site.address;
  if (!a) return null;
  const q = [a.street, a.city, a.region, a.postalCode].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
