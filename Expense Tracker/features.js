// Extra features. Load after script.js.
const $ = (id) => document.getElementById(id);
const load = (key, fallback) => JSON.parse(localStorage.getItem(key)) || fallback;
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let budgets = load("budgets", {});
let recurring = load("recurring", []);

// Local date (toISOString gives UTC, which can be yesterday in India)
const localDate = () => new Date().toLocaleDateString("en-CA");
$("incomeDate").defaultValue = $("expenseDate").defaultValue = localDate();
$("incomeDate").value = $("expenseDate").value = localDate();

// Search and month filter
const baseTable = updateTransactionTable;
updateTransactionTable = function () {
  const all = transactions;
  const q = $("searchBox").value.trim().toLowerCase();
  const month = $("monthFilter").value;
  transactions = all.filter((t) =>
    `${t.category} ${t.description || ""} ${t.payment || ""} ${t.note || ""} ${Math.abs(t.amount)}`.toLowerCase().includes(q) &&
    t.date.startsWith(month));
  baseTable();
  transactions = all;
};
$("searchBox").oninput = $("monthFilter").onchange = () => updateTransactionTable();

// Monthly budgets per category
function renderBudgets() {
  const list = $("budgetList");
  list.textContent = "";
  Object.entries(budgets).forEach(([category, limit]) => {
    const spent = transactions
      .filter((t) => t.type === "expense" && t.category === category && t.date.startsWith(localDate().slice(0, 7)))
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const pct = (spent / limit) * 100;
    const row = document.createElement("li");
    row.textContent = `${category}: ${rupees(spent)} of ${rupees(limit)}` +
      (pct > 100 ? " (over budget)" : pct >= 80 ? " (almost used up)" : "");
    const bar = document.createElement("progress");
    bar.max = limit;
    bar.value = spent;
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.onclick = () => { delete budgets[category]; save("budgets", budgets); renderBudgets(); };
    row.append(" ", remove, bar);
    list.append(row);
  });
}
$("budgetSave").onclick = () => {
  const category = $("budgetCategory").value;
  const limit = Number($("budgetAmount").value);
  if (!(limit > 0)) return showNotification("Enter a budget limit above 0", "error");
  budgets[category] = limit;
  showNotification(`${category} budget saved`);
  save("budgets", budgets);
  $("budgetAmount").value = "";
  renderBudgets();
};
const baseDashboard = updateDashboard;
updateDashboard = function () { baseDashboard(); renderBudgets(); };

// Monthly recurring expenses
function renderRecurring() {
  const list = $("recurringList");
  list.textContent = recurring.length ? "" : "None yet. Tick \"Repeat monthly\" when adding an expense.";
  recurring.forEach((r, i) => {
    const row = document.createElement("li");
    row.textContent = `${r.description || r.category}: ${rupees(r.amount)} on day ${r.day} `;
    const stop = document.createElement("button");
    stop.textContent = "Stop";
    stop.onclick = () => { recurring.splice(i, 1); save("recurring", recurring); renderRecurring(); };
    row.append(stop);
    list.append(row);
  });
}

// Adds any payments that fell due since the app was last opened
function applyRecurring() {
  let added = 0;
  recurring.forEach((r) => {
    for (;;) {
      const [y, m] = r.last.split("-").map(Number);
      const days = new Date(y, m + 1, 0).getDate();
      const due = new Date(y, m, Math.min(r.day, days)).toLocaleDateString("en-CA");
      if (due > localDate()) break;
      transactions.unshift({ id: Date.now() + added++, date: due, category: r.category,
        description: r.description, payment: r.payment, note: r.note, amount: -r.amount, status: "Success", type: "expense" });
      monthlyExpenses += r.amount;
      r.last = due.slice(0, 7);
    }
  });
  if (added) { saveToLocalStorage(); save("recurring", recurring); }
}

const baseAddExpense = addExpense;
addExpense = function () {
  const repeat = $("repeatMonthly").checked && editingExpenseId === null;
  const count = transactions.length;
  baseAddExpense();
  if (repeat && transactions.length > count) {
    const t = transactions[0];
    recurring.push({ category: t.category, description: t.description, amount: -t.amount,
      day: Number(t.date.slice(8)), last: t.date.slice(0, 7) });
    save("recurring", recurring);
    applyRecurring();
    updateDashboard();
    updateTransactionTable();
    renderRecurring();
  }
};

// Quick add: "250 lunch"
const keywords = {
  food: /lunch|dinner|breakfast|food|chai|coffee|grocer|swiggy|zomato/i,
  transport: /uber|ola|metro|bus|petrol|fuel|taxi|auto/i,
  utilities: /bill|electric|water|wifi|internet|recharge|rent/i,
  entertainment: /movie|netflix|spotify|game/i,
  shopping: /shop|clothes|shoes|amazon|flipkart/i,
};
$("quickForm").onsubmit = (e) => {
  e.preventDefault();
  const match = $("quickText").value.trim().match(/^(\d+(?:\.\d+)?)(?:\s+(.+))?$/);
  if (!match) return showNotification("Start with the amount, like 250 or 250 lunch", "error");
  closeModal("expenseModal"); // clear any earlier edit
  $("expenseAmount").value = match[1];
  $("expenseDescription").value = match[2] || "";
  $("expenseCategory").value = Object.keys(keywords).find((k) => keywords[k].test(match[2] || "")) || "other";
  addExpense();
  $("quickText").value = "";
};

// Export all transactions as CSV
document.querySelector(".export-btn").onclick = () => {
  const cell = (v) => `"${String(v ?? "").replace(/^[=+@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["Date", "Type", "Category", "Description", "Amount", "Payment", "Note"],
    ...transactions.map((t) => [t.date, t.type, t.category, t.description, t.amount, t.payment, t.note])];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  link.download = "transactions.csv";
  link.click();
  URL.revokeObjectURL(link.href);
};

applyRecurring();
renderRecurring();
