// Opening hours in Miami time (America/New_York) with the real data/site.json: Mon-Fri 7 a.m.-9 p.m., Sat-Sun 6 a.m.-midnight.
// A close time of "24:00" means midnight at the end of that day. Boundaries are tested in winter (EST) and summer (EDT).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openStatus, formatTime, hoursGroups, placeholders } from "../../public/js/site-core.js";
import { buildJsonLd, checkSite } from "../../scripts/build.mjs";

const site = JSON.parse(readFileSync(new URL("../../data/site.json", import.meta.url), "utf8"));
const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const at = (iso) => openStatus(site.hours, new Date(iso));

test("site.json: the owner's hours are set and confirmed, with the four holiday closures kept in the copy", () => {
  assert.equal(site.hoursConfirmed, true);
  for (const d of ["mon", "tue", "wed", "thu", "fri"]) assert.deepEqual(site.hours[d], [["07:00", "21:00"]], d);
  for (const d of ["sat", "sun"]) assert.deepEqual(site.hours[d], [["06:00", "24:00"]], d);
  assert.deepEqual(checkSite(site), []);
  const strings = readFileSync(new URL("../../public/js/site-strings.js", import.meta.url), "utf8");
  for (const holiday of ["Thanksgiving", "Christmas Eve", "Christmas Day", "Easter Sunday"]) assert.ok(strings.includes(holiday), holiday);
});

test("weekday boundaries (December, EST = UTC-5)", () => {
  assert.deepEqual(at("2026-12-07T11:59:00Z"), { open: false, opensAt: "07:00", opensDay: "mon" }); // Mon 6:59 a.m.
  assert.deepEqual(at("2026-12-07T12:00:00Z"), { open: true, closesAt: "21:00" }); // Mon 7:00 a.m.
  assert.deepEqual(at("2026-12-08T01:59:00Z"), { open: true, closesAt: "21:00" }); // Mon 8:59 p.m.
  assert.deepEqual(at("2026-12-08T02:00:00Z"), { open: false, opensAt: "07:00", opensDay: "tue" }); // Mon 9:00 p.m.
  assert.deepEqual(at("2026-12-12T02:30:00Z"), { open: false, opensAt: "06:00", opensDay: "sat" }); // Fri 9:30 p.m.: next opening is Saturday 6 a.m.
});

test("weekend boundaries and the midnight close (EST)", () => {
  assert.deepEqual(at("2026-12-12T10:59:00Z"), { open: false, opensAt: "06:00", opensDay: "sat" }); // Sat 5:59 a.m.
  assert.deepEqual(at("2026-12-12T11:00:00Z"), { open: true, closesAt: "24:00" }); // Sat 6:00 a.m.
  assert.deepEqual(at("2026-12-13T04:59:00Z"), { open: true, closesAt: "24:00" }); // Sat 11:59 p.m.: still open
  assert.deepEqual(at("2026-12-13T05:00:00Z"), { open: false, opensAt: "06:00", opensDay: "sun" }); // Sun 12:00 a.m.: closed until 6
  assert.deepEqual(at("2026-12-13T05:30:00Z"), { open: false, opensAt: "06:00", opensDay: "sun" }); // Sun 12:30 a.m.
  assert.deepEqual(at("2026-12-13T11:00:00Z"), { open: true, closesAt: "24:00" }); // Sun 6:00 a.m.
  assert.deepEqual(at("2026-12-14T04:59:00Z"), { open: true, closesAt: "24:00" }); // Sun 11:59 p.m.
  assert.deepEqual(at("2026-12-14T05:00:00Z"), { open: false, opensAt: "07:00", opensDay: "mon" }); // Mon 12:00 a.m.: closed until 7
});

test("summer time (EDT = UTC-4) uses Miami's clock, not the phone's", () => {
  assert.deepEqual(at("2026-07-04T10:00:00Z"), { open: true, closesAt: "24:00" }); // Sat 6:00 a.m. EDT
  assert.deepEqual(at("2026-07-04T09:59:00Z"), { open: false, opensAt: "06:00", opensDay: "sat" }); // Sat 5:59 a.m. EDT
  assert.deepEqual(at("2026-07-05T03:59:00Z"), { open: true, closesAt: "24:00" }); // Sat 11:59 p.m. EDT
  assert.equal(at("2026-07-05T04:00:00Z").open, false); // Sun 12:00 a.m. EDT
  assert.equal(at("2026-07-08T00:59:00Z").open, true); // Tue 8:59 p.m. EDT
  assert.equal(at("2026-07-08T01:00:00Z").open, false); // Tue 9:00 p.m. EDT
});

test("midnight reads as a word in all three languages; other times keep their format", () => {
  assert.equal(formatTime("24:00", "en"), "midnight");
  assert.equal(formatTime("24:00", "es"), "medianoche");
  assert.equal(formatTime("24:00", "ht"), "minwi");
  assert.equal(formatTime("21:00", "en"), "9:00 p.m.");
  assert.equal(formatTime("07:00", "en"), "7:00 a.m.");
  assert.equal(formatTime("06:00", "en"), "6:00 a.m.");
  assert.equal(formatTime("12:00", "en"), "12:00 p.m.");
});

test("hours are grouped for one short line", () => {
  const g = hoursGroups(site.hours);
  assert.deepEqual(g.map((x) => x.days), [["mon", "tue", "wed", "thu", "fri"], ["sat", "sun"]]);
});

test("checkSite accepts 24:00 only as a closing time", () => {
  assert.deepEqual(checkSite({ name: "x", hours: { sat: [["06:00", "24:00"]] } }), []);
  assert.equal(checkSite({ name: "x", hours: { sat: [["24:00", "24:00"]] } }).length, 1);
  assert.equal(checkSite({ name: "x", hours: { sat: [["06:00", "25:00"]] } }).length, 1);
  assert.equal(checkSite({ name: "x", hours: { sat: [["06:00", "24:01"]] } }).length, 1);
});

test("schema.org: openingHoursSpecification for every day, midnight written as 23:59, address and founders present", () => {
  const ld = JSON.parse(buildJsonLd(site, menu));
  const specs = ld.openingHoursSpecification;
  assert.equal(specs.length, 7);
  const sat = specs.find((s) => s.dayOfWeek === "Saturday"), mon = specs.find((s) => s.dayOfWeek === "Monday");
  assert.deepEqual([sat.opens, sat.closes], ["06:00", "23:59"]);
  assert.deepEqual([mon.opens, mon.closes], ["07:00", "21:00"]);
  assert.equal(ld.address.streetAddress, "777 Glades Road");
  assert.equal(ld.address.addressLocality, "Boca Raton");
  assert.equal(ld.address.postalCode, "33431");
  assert.equal(ld.telephone, "(561) 297-3000");
  assert.deepEqual(ld.founder.map((p) => p.name), ["Abdur", "Naomi", "Holly"]);
});

test("placeholders: hours and story are no longer open placeholders", () => {
  const todo = placeholders(site, menu);
  assert.ok(!todo.includes("hours") && !todo.includes("story") && !todo.includes("ownerStory"));
  assert.ok(site.address && site.phone);
  assert.equal("ownerStory" in site, false);
});
