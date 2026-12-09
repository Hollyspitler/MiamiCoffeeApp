// Example 3: decide which install UI to show: Android button, iOS hint, or nothing.
// Run: node knowledge/pwa-mobile-engineer/examples/03-install-ui.mjs
// Facts: knowledge/pwa-mobile-engineer/docs/install-ios-and-android.md
import assert from "node:assert/strict";

/** env = { userAgent, standalone (display-mode or navigator.standalone), hasPromptEvent, dismissed } */
export function installUi({ userAgent, standalone, hasPromptEvent, dismissed }) {
  if (standalone) return "none";                           // already installed
  if (hasPromptEvent) return "android-button";             // beforeinstallprompt fired
  const iOS = /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && /Mobile\//.test(userAgent)); // iPadOS reports as Mac
  if (iOS && !dismissed) return "ios-share-hint";          // no install event on iOS
  return "none";
}

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const pixel = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

assert.equal(installUi({ userAgent: iphone, standalone: false, hasPromptEvent: false, dismissed: false }), "ios-share-hint");
assert.equal(installUi({ userAgent: iphone, standalone: true, hasPromptEvent: false, dismissed: false }), "none");
assert.equal(installUi({ userAgent: iphone, standalone: false, hasPromptEvent: false, dismissed: true }), "none");
assert.equal(installUi({ userAgent: pixel, standalone: false, hasPromptEvent: true, dismissed: false }), "android-button");
assert.equal(installUi({ userAgent: pixel, standalone: false, hasPromptEvent: false, dismissed: false }), "none");
console.log("OK: install UI chosen correctly for iPhone, installed app, dismissed hint and Android");

/* In the page:
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let dismissed = false; try { dismissed = localStorage.getItem("mcc-ios-hint") === "x"; } catch {}
show(installUi({ userAgent: navigator.userAgent, standalone, hasPromptEvent: !!installPrompt, dismissed }));
*/
