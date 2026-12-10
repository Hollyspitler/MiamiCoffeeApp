// /console/reset/?token_hash=…&type=recovery → verifyOtp → new password → back to the console.
import { supabase, configured, authMessage, urlError } from "/console/auth.js";

const $ = (id) => document.getElementById(id);
const status = $("reset-status");

async function start() {
  if (!configured) { status.textContent = "Sign-in isn't set up yet."; return; }
  const q = new URLSearchParams(location.search);
  const err = urlError();
  if (err) { status.textContent = err; return; }
  const tokenHash = q.get("token_hash");
  if (!tokenHash || q.get("type") !== "recovery") { status.textContent = "This page needs the link from your reset email. Ask for a new one from the log-in page."; return; }
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
  history.replaceState(null, "", location.pathname); // the link works once; don't keep it in history
  if (error) { status.textContent = authMessage(error); return; }
  status.textContent = "";
  $("reset-form").hidden = false;
  $("rs-pass").focus();
}

$("reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("reset-msg");
  if ($("rs-pass").value !== $("rs-pass2").value) { msg.textContent = "The two passwords don't match."; return; }
  msg.textContent = "Saving…";
  const { error } = await supabase.auth.updateUser({ password: $("rs-pass").value });
  if (error) { msg.textContent = authMessage(error); return; }
  msg.textContent = "Password saved. Opening the console…";
  location.assign("/console/");
});

start();
