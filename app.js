const form = document.getElementById("expenseForm");
const titleEl = document.getElementById("title");
const amountEl = document.getElementById("amount");
const paidByEl = document.getElementById("paidBy");
const membersEl = document.getElementById("members");

const settlementsEl = document.getElementById("settlements");
const expensesListEl = document.getElementById("expensesList");
const totalTextEl = document.getElementById("totalText");

let expenses = [];

function cleanName(name) {
  return name.trim().replace(/\s+/g, " ");
}

function getBalances(items) {
  const net = {};

  for (const item of items) {
    const payer = cleanName(item.paid_by);
    const people = item.members.map(cleanName).filter(Boolean);
    if (!payer || people.length === 0) continue;

    const share = item.amount / people.length;
    net[payer] = (net[payer] || 0) + item.amount;

    for (const person of people) {
      net[person] = (net[person] || 0) - share;
    }
  }

  return net;
}

function getSettlements(net) {
  const givers = [];
  const receivers = [];

  for (const [person, balance] of Object.entries(net)) {
    const val = Math.round(balance * 100) / 100;
    if (val < -0.01) givers.push({ person, amt: Math.abs(val) });
    if (val > 0.01) receivers.push({ person, amt: val });
  }

  const result = [];
  let i = 0;
  let j = 0;

  while (i < givers.length && j < receivers.length) {
    const pay = Math.min(givers[i].amt, receivers[j].amt);
    result.push({
      from: givers[i].person,
      to: receivers[j].person,
      amount: Math.round(pay * 100) / 100
    });

    givers[i].amt = Math.round((givers[i].amt - pay) * 100) / 100;
    receivers[j].amt = Math.round((receivers[j].amt - pay) * 100) / 100;

    if (givers[i].amt <= 0.01) i++;
    if (receivers[j].amt <= 0.01) j++;
  }

  return result;
}

function renderAll() {
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  totalTextEl.textContent = `₹${total.toFixed(2)}`;

  if (expenses.length === 0) {
    expensesListEl.innerHTML = "No expenses added yet.";
    settlementsEl.innerHTML = "No pending settlements.";
    return;
  }

  expensesListEl.innerHTML = expenses
    .map(
      (e) => `
      <div class="row-item">
        <div>
          <div><strong>${escapeHtml(e.title)}</strong> — ₹${Number(e.amount).toFixed(2)}</div>
          <div class="small">Paid by ${escapeHtml(e.paid_by)} | Split: ${e.members.map(escapeHtml).join(", ")}</div>
        </div>
        <button class="del" onclick="removeExpense(${e.id})">Delete</button>
      </div>
    `
    )
    .join("");

  const settlements = getSettlements(getBalances(expenses));
  settlementsEl.innerHTML =
    settlements.length === 0
      ? "All settled!"
      : settlements
          .map(
            (s) => `
          <div class="row-item">
            <span><strong>${escapeHtml(s.from)}</strong> pays <strong>${escapeHtml(s.to)}</strong></span>
            <strong>₹${s.amount.toFixed(2)}</strong>
          </div>
        `
          )
          .join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function fetchExpenses() {
  const res = await fetch("/api/expenses");
  expenses = await res.json();
  renderAll();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = cleanName(titleEl.value);
  const amount = parseFloat(amountEl.value);
  const paid_by = cleanName(paidByEl.value);
  const members = membersEl.value.split(",").map(cleanName).filter(Boolean);

  if (!title || !amount || amount <= 0 || !paid_by || members.length === 0) return;
  if (!members.includes(paid_by)) members.unshift(paid_by);

  await fetch("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, amount, paid_by, members })
  });

  form.reset();
  fetchExpenses();
});

async function removeExpense(id) {
  await fetch(`/api/expenses/${id}`, { method: "DELETE" });
  fetchExpenses();
}

fetchExpenses();
