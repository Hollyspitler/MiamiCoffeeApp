// Example 1: "Open now · closes 6 PM" computed in shop time (America/New_York), whatever the phone's zone.
// Run: TZ=Europe/Madrid node knowledge/frontend-engineer/examples/01-open-now.mjs   (works in any TZ)
import assert from "node:assert/strict";

const SHOP_TZ = "America/New_York";
const hours = { timezone: SHOP_TZ,
  weekly: { mon: [["07:00", "18:00"]], tue: [["07:00", "18:00"]], wed: [["07:00", "18:00"]], thu: [["07:00", "18:00"]],
            fri: [["07:00", "21:00"]], sat: [["08:00", "21:00"]], sun: [["08:00", "15:00"]] },
  exceptions: [{ date: "2026-12-25", closed: true, note: { en: "Closed for Christmas", es: "Cerrado por Navidad" } }] };

function shopNow(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: SHOP_TZ, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((p) => [p.type, p.value]));
  return { day: parts.weekday.toLowerCase().slice(0, 3), ymd: `${parts.year}-${parts.month}-${parts.day}`,
           minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmt12 = (hhmm, lang) => { const [h, m] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: m ? "2-digit" : undefined, timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, 0, 1, h, m))); };

export function openStatus(date, lang = "en") {
  const { day, ymd, minutes } = shopNow(date);
  const ex = hours.exceptions.find((e) => e.date === ymd);
  if (ex?.closed) return { open: false, text: ex.note[lang] };
  for (const [from, to] of hours.weekly[day] ?? []) {
    if (minutes >= toMin(from) && minutes < toMin(to))
      return { open: true, text: lang === "es" ? `Abierto · cierra a las ${fmt12(to, "es")}` : `Open now · closes ${fmt12(to)}` };
  }
  return { open: false, text: lang === "es" ? "Cerrado ahora" : "Closed now" };
}

// Wed 2026-12-09 15:00 UTC = 10:00 in Miami (EST, UTC-5)
assert.deepEqual(openStatus(new Date("2026-12-09T15:00:00Z")), { open: true, text: "Open now · closes 6 PM" });
// 23:30 UTC = 18:30 Miami → closed (even though it's 00:30 in Madrid the next day)
assert.equal(openStatus(new Date("2026-12-09T23:30:00Z")).open, false);
// Summer (EDT, UTC-4): Mon 2026-07-06 11:30 UTC = 07:30 Miami → open
assert.equal(openStatus(new Date("2026-07-06T11:30:00Z")).open, true);
// Christmas exception, Spanish
assert.deepEqual(openStatus(new Date("2026-12-25T16:00:00Z"), "es"), { open: false, text: "Cerrado por Navidad" });
assert.match(openStatus(new Date("2026-12-11T15:00:00Z"), "es").text, /^Abierto · cierra a las 9/);
console.log(`OK (process TZ=${process.env.TZ ?? "system"}): open/closed computed in Miami time, DST and holiday handled`);
