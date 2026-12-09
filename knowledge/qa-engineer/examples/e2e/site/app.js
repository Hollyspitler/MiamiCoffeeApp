// Minimal app logic for the test fixture: render the drink pick and the menu, with a safe fallback.
const $ = (id) => document.getElementById(id);

async function loadPick() {
  try {
    const res = await fetch("/api/weather");
    if (!res.ok) throw new Error(String(res.status));
    const { pick } = await res.json();
    show(pick);
  } catch {
    show({ style: "iced", drink: "Iced latte", reason: "Today's pick" }); // never show an error to customers
  }
}
function show(pick) {
  $("pick-style").textContent = `${pick.style === "hot" ? "Hot" : "Iced"}: ${pick.drink}`;
  $("pick-reason").textContent = pick.reason;
}

async function loadMenu() {
  const res = await fetch("/menu.json");
  const menu = await res.json();
  for (const item of menu.items) {
    const li = document.createElement("li");
    li.textContent = `${item.name.en} — $${item.price.toFixed(2)}`; // textContent, never innerHTML
    $("menu-list").append(li);
  }
}

loadPick();
loadMenu();
