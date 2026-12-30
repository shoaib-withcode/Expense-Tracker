// More features. Load after features.js.
const clean = (s) => String(s || "").replace(/[<>&"']/g, "").trim(); // script.js uses innerHTML
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const money = rupees;
const refresh = () => { saveToLocalStorage(); updateDashboard(); updateTransactionTable(); populateCategoryFilter(); };
const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

// Custom categories
let custom = load("categories", []);
const addOption = (name) => {
  $("expenseCategory").add(new Option(cap(name), name));
  $("budgetCategory").add(new Option(cap(name)));
};
custom.forEach(addOption);
$("catAdd").onclick = () => {
  const name = clean($("catName").value).toLowerCase();
  if (!name) return showNotification("Type a category name", "error");
  if ([...$("expenseCategory").options].some((o) => o.value === name)) return showNotification("That category already exists", "error");
  showNotification(`${cap(name)} added`);
  custom.push(name); save("categories", custom); addOption(name); $("catName").value = "";
};

// Payment method, note, automatic category
let pendingPayment = "";
const addWithExtras = addExpense;
addExpense = function () {
  const id = editingExpenseId, before = new Set(transactions.map((t) => t.id));
  const payment = pendingPayment || $("payment").value, note = clean($("note").value);
  const repeat = $("repeatMonthly").checked, rules = recurring.length;
  addWithExtras();
  // only apply extras if the save succeeded
  const saved = transactions.filter((t) => id === null ? !before.has(t.id) : editingExpenseId === null && t.id === id);
  if (!saved.length) return;
  saved.forEach((t) => Object.assign(t, { payment, note }));
  if (repeat && recurring.length > rules) {
    Object.assign(recurring[recurring.length - 1], { payment, note });
    save("recurring", recurring);
  }
  refresh();
};
const baseEdit = editTransaction;
editTransaction = function (id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;
  // imported categories may not be in the dropdown yet
  const list = $(tx.type === "income" ? "incomeCategory" : "expenseCategory");
  const value = tx.category.toLowerCase();
  if (![...list.options].some((o) => o.value === value)) list.add(new Option(tx.category, value));
  baseEdit(id);
  if (tx.type === "expense") {
    $("payment").value = tx.payment || "Cash";
    $("note").value = tx.note || "";
  }
};
$("expenseDescription").oninput = (e) => {
  const guess = Object.keys(keywords).find((k) => keywords[k].test(e.target.value));
  if (guess) $("expenseCategory").value = guess;
};

// Quick add: "250 lunch UPI", typed or spoken
const baseQuick = $("quickForm").onsubmit;
$("quickForm").onsubmit = (e) => {
  const found = $("quickText").value.match(/\s+(upi|cash|card)\s*$/i);
  if (found) $("quickText").value = $("quickText").value.slice(0, found.index);
  pendingPayment = found ? (found[1].toLowerCase() === "upi" ? "UPI" : cap(found[1].toLowerCase())) : "Cash";
  baseQuick(e);
  pendingPayment = "";
};
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
$("voice").hidden = !Speech;
$("voice").onclick = () => {
  const r = new Speech();
  r.lang = "en-IN";
  r.onresult = (e) => ($("quickText").value = e.results[0][0].transcript);
  r.start();
};

// Real dashboard figures, trend chart and insights
const sum = (list) => list.reduce((s, t) => s + Math.abs(t.amount), 0);
const monthKey = (back) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - back); return d.toLocaleDateString("en-CA").slice(0, 7); };
const spentIn = (prefix, category) => sum(transactions.filter((t) => t.type === "expense" && t.date.startsWith(prefix) && (!category || t.category === category)));
const dashboardBefore = updateDashboard;
updateDashboard = function () {
  monthlyIncome = sum(transactions.filter((t) => t.type === "income" && t.date.startsWith(monthKey(0))));
  monthlyExpenses = spentIn(monthKey(0));
  dashboardBefore();
  const week = new Date(Date.now() - 6 * 864e5).toLocaleDateString("en-CA");
  const values = [spentIn(localDate()), sum(transactions.filter((t) => t.type === "expense" && t.date >= week && t.date <= localDate())), monthlyExpenses];
  document.querySelectorAll(".period-values span").forEach((s, i) => (s.textContent = money(values[i])));

  const months = [5, 4, 3, 2, 1, 0].map(monthKey);
  const max = Math.max(1, ...months.map((m) => spentIn(m)));
  const chart = document.querySelector(".chart-container");
  chart.textContent = "";
  months.forEach((m) => {
    const bar = el("div", "");
    bar.className = "chart-bar active";
    bar.style.height = `${(spentIn(m) / max) * 100}%`;
    bar.title = `${m}: ${money(spentIn(m))}`;
    chart.append(bar);
  });
  const labels = document.querySelector(".chart-labels");
  labels.textContent = "";
  months.forEach((m) => labels.append(el("span", new Date(m + "-01T00:00").toLocaleString("en", { month: "short" }))));

  const insights = $("insights");
  insights.textContent = "";
  [...new Set(transactions.map((t) => t.category))].forEach((c) => {
    const now = spentIn(monthKey(0), c), before = spentIn(monthKey(1), c);
    if (now && before && now !== before)
      insights.append(el("li", `${c} spending is ${now > before ? "up" : "down"} ${Math.round(Math.abs(now / before - 1) * 100)}% from last month.`));
  });
  if (!insights.children.length) {
    const totals = [...new Set(transactions.map((t) => t.category))].map((c) => [c, spentIn(monthKey(0), c)]).sort((a, b) => b[1] - a[1]);
    insights.append(el("li", totals[0]?.[1] ? `Top category this month: ${totals[0][0]}, ${money(totals[0][1])}.` : "Add an expense to see insights."));
  }
};
document.querySelectorAll(".change").forEach((c) => c.remove()); // fake "12%" text

// Savings goals
let goals = load("goals", []);
function renderGoals() {
  $("goalList").textContent = "";
  goals.forEach((g, i) => {
    const li = el("li", `${g.name}: ${money(g.saved)} of ${money(g.target)} `);
    const add = el("button", "Add money"), remove = el("button", "Remove");
    add.onclick = () => { const entry = prompt("Amount saved");
      if (entry === null) return;
      if (!(Number(entry) > 0)) return showNotification("Enter an amount above 0", "error");
      g.saved += Number(entry); save("goals", goals); renderGoals(); };
    remove.onclick = () => { goals.splice(i, 1); save("goals", goals); renderGoals(); };
    const bar = el("progress", "");
    bar.max = g.target; bar.value = g.saved;
    li.append(add, " ", remove, bar);
    $("goalList").append(li);
  });
}
$("goalAdd").onclick = () => {
  const name = $("goalName").value.trim(), target = Number($("goalTarget").value);
  if (!name || !(target > 0)) return showNotification("Enter a goal name and a target above 0", "error");
  goals.push({ name, target, saved: 0 }); save("goals", goals); renderGoals();
  $("goalName").value = $("goalTarget").value = "";
};

// Bill split
$("splitAmount").oninput = $("splitPeople").oninput = () => {
  const total = Number($("splitAmount").value), people = Number($("splitPeople").value);
  const valid = total > 0 && Number.isInteger(people) && people >= 1;
  const filled = $("splitAmount").value && $("splitPeople").value;
  $("splitResult").textContent = valid ? `Each pays ₹${(total / people).toFixed(2)}`
    : filled ? "Enter a total above 0 and a whole number of people" : "";
};

// Dark mode
document.body.classList.toggle("dark", load("dark", false));
$("darkToggle").onclick = () => save("dark", document.body.classList.toggle("dark"));
$("pdf").onclick = () => window.print(); // choose "Save as PDF"

// Import a CSV bank statement
const parseRow = (line) => line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
$("csvFile").onchange = async (e) => {
  const [head, ...rows] = (await e.target.files[0].text()).trim().split(/\r?\n/).map(parseRow);
  const col = (re) => head.findIndex((h) => re.test(h));
  const d = col(/date/i), desc = col(/desc|narration|particular/i), debit = col(/debit|withdraw/i),
    credit = col(/credit|deposit/i), amt = col(/^amount/i), type = col(/^type/i), cat = col(/^category/i),
    pay = col(/^payment/i), memo = col(/^note/i);
  const num = (v) => Number(String(v || "").replace(/[^\d.-]/g, "")) || 0;
  let added = 0;
  // match each saved entry once, so identical payments in one file are all kept
  const unmatched = [...transactions];
  rows.forEach((r) => {
    const parts = (r[d] || "").split(/[-/]/);
    if (parts.length !== 3) return;
    const [y, m, day] = parts[0].length === 4 ? parts : [...parts].reverse(); // DD/MM/YYYY
    const date = `${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const value = amt >= 0 ? num(r[amt]) : num(r[credit]) - num(r[debit]);
    if (!value || isNaN(Date.parse(date))) return;
    const label = type >= 0 ? r[type] || "" : "";
    const kind = /^(income|credit|cr|deposit)/i.test(label) ? "income"
      : /^(expense|debit|dr|withdraw)/i.test(label) ? "expense" : value > 0 ? "income" : "expense";
    const description = clean(r[desc]);
    const amount = kind === "income" ? Math.abs(value) : -Math.abs(value);
    const match = unmatched.findIndex((t) => t.date === date && t.amount === amount && (t.description || "") === description);
    if (match >= 0) return void unmatched.splice(match, 1);
    const guess = Object.keys(keywords).find((k) => keywords[k].test(description)) || "other";
    transactions.push({ id: Date.now() + added++, date, description, amount, type: kind,
      category: clean(r[cat]) || cap(guess), status: "Success",
      payment: clean(r[pay]), note: clean(r[memo]) });
  });
  transactions.sort((a, b) => b.date.localeCompare(a.date));
  refresh();
  showNotification(`Imported ${added} transactions`, added ? "success" : "error");
  e.target.value = "";
};

// Reminders for recurring payments due within 3 days
recurring.forEach((r) => {
  const [y, m] = r.last.split("-").map(Number);
  const due = new Date(y, m, Math.min(r.day, new Date(y, m + 1, 0).getDate()));
  if (due - Date.now() < 3 * 864e5) showNotification(`Due soon: ${r.description || r.category} (${rupees(r.amount)})`);
});

renderGoals();

// Greeting and today's date
const hour = new Date().getHours();
$("greeting").textContent = `Good ${hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening"}, Shoaib!`;
$("todayText").textContent = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

// Stop minus signs and "e" being typed or kept in number boxes
document.querySelectorAll('input[type="number"]').forEach((input) => {
  input.min = input.id === "splitPeople" ? 1 : 0.01;
  input.step = input.id === "splitPeople" ? 1 : "any";
  input.addEventListener("keydown", (e) => ["-", "+", "e", "E"].includes(e.key) && e.preventDefault());
  input.addEventListener("input", () => { if (Number(input.value) < 0) input.value = ""; });
});
