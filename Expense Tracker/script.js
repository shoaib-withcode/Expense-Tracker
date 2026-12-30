// ---- Seed data (fixed: was "transaction", singular, but every function
// below referenced "transactions" -> ReferenceError on every add. Also
// added "category" + "description" fields, which were missing entirely. ----
let transactions = JSON.parse(localStorage.getItem("transactions")) || [
  {
    id: 1,
    date: "2026-01-14",
    category: "Subcription",
    description: "Monthly subscription",
    amount: -440,
    status: "Success",
    type: "expense",
  },
  {
    id: 2,
    date: "2026-01-10",
    category: "Subcription",
    description: "Monthly subscription",
    amount: -440,
    status: "Success",
    type: "expense",
  },
  {
    id: 3,
    date: "2026-01-08",
    category: "Subcription",
    description: "Monthly subscription",
    amount: -440,
    status: "Success",
    type: "expense",
  },
];

let monthlyIncome = Number(localStorage.getItem("monthlyIncome")) || 2645;
let monthlyExpenses = Number(localStorage.getItem("monthlyExpenses")) || 1895;

// Tracks which transaction is being edited (null = adding new)
let editingIncomeId = null;
let editingExpenseId = null;

const today = new Date().toLocaleDateString("en-CA"); // local date, not UTC
const rupees = (n) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let showAll = false;
const setTitle = (kind, verb) => {
  document.querySelector(`#${kind}Modal .modal-title`).textContent = `${verb} ${kind === "income" ? "Income" : "Expense"}`;
  document.querySelector(`#${kind}Modal .modal-footer .btn-primary`).textContent = verb === "Edit" ? "Save changes" : `Add ${kind === "income" ? "Income" : "Expense"}`;
};
document.getElementById("incomeDate").value = today;
document.getElementById("expenseDate").value = today;

function openIncomeModal() {
  editingIncomeId = null;
  setTitle("income", "Add");
  document.getElementById("incomeModal").style.display = "block";
  document.body.style.overflow = "hidden";
}
function openExpenseModal() {
  editingExpenseId = null;
  setTitle("expense", "Add");
  document.getElementById("expenseModal").style.display = "block";
  document.body.style.overflow = "hidden";
}

function closeModal(modalId) {
  document.getElementById(modalId).style.display = "none";
  document.body.style.overflow = "auto";

  if (modalId === "incomeModal") {
    document.getElementById("incomeForm").reset();
    document.getElementById("incomeDate").value = today;
    editingIncomeId = null;
  } else {
    document.getElementById("expenseForm").reset();
    document.getElementById("expenseDate").value = today;
    editingExpenseId = null;
  }
}

window.onclick = function (event) {
  const incomeModal = document.getElementById("incomeModal");
  const expenseModal = document.getElementById("expenseModal");

  if (event.target === incomeModal) {
    closeModal("incomeModal");
  }
  if (event.target === expenseModal) {
    closeModal("expenseModal");
  }

  // Close any open action-menu dropdowns when clicking elsewhere
  if (!event.target.closest(".action-wrap")) {
    document.querySelectorAll(".action-menu.show").forEach((menu) => {
      menu.classList.remove("show");
    });
  }
};

function addIncome() {
  const amount = parseFloat(document.getElementById("incomeAmount").value);
  const category = document.getElementById("incomeCategory").value;
  const description = document.getElementById("incomeDescription").value; // fixed typo: "descriptionn"
  const date = document.getElementById("incomeDate").value;

  if (!(amount > 0) || !category || !date) {
    alert("Enter an amount above 0, a category and a date");
    return;
  }

  if (editingIncomeId !== null) {
    // Editing an existing income transaction
    const tx = transactions.find((t) => t.id === editingIncomeId);
    monthlyIncome -= tx.amount; // remove old amount from total
    tx.date = date;
    tx.category = category.charAt(0).toUpperCase() + category.slice(1);
    tx.description = description;
    tx.amount = amount;
    monthlyIncome += amount;
    showNotification("Income updated successfully", "success");
  } else {
    const newTransaction = {
      id: Date.now(),
      date: date,
      category: category.charAt(0).toUpperCase() + category.slice(1),
      amount: amount,
      status: "Success",
      type: "income",
      description: description,
    };
    transactions.unshift(newTransaction);
    monthlyIncome += amount;
    showNotification("Income added successfully", "success");
  }

  saveToLocalStorage();
  updateDashboard();
  updateTransactionTable();
  populateCategoryFilter();

  closeModal("incomeModal");
}

function addExpense() {
  const amount = parseFloat(document.getElementById("expenseAmount").value);
  const category = document.getElementById("expenseCategory").value;
  const description = document.getElementById("expenseDescription").value; // fixed typo: "descriptionn"
  const date = document.getElementById("expenseDate").value;

  if (!(amount > 0) || !category || !date) {
    alert("Enter an amount above 0, a category and a date");
    return;
  }

  if (editingExpenseId !== null) {
    // Editing an existing expense transaction
    const tx = transactions.find((t) => t.id === editingExpenseId);
    monthlyExpenses -= Math.abs(tx.amount); // remove old amount from total
    tx.date = date;
    tx.category = category.charAt(0).toUpperCase() + category.slice(1);
    tx.description = description;
    tx.amount = -amount;
    monthlyExpenses += amount;
    showNotification("Expense updated successfully", "success");
  } else {
    const newTransaction = {
      id: Date.now(),
      date: date,
      category: category.charAt(0).toUpperCase() + category.slice(1),
      amount: -amount,
      status: "Success",
      type: "expense",
      description: description,
    };
    transactions.unshift(newTransaction);
    monthlyExpenses += amount;
    showNotification("Expense added successfully", "success");
  }

  saveToLocalStorage();
  updateDashboard();
  updateTransactionTable();
  populateCategoryFilter();

  closeModal("expenseModal");
}

// ---- New: edit / delete ----
function toggleActionMenu(btn) {
  const menu = btn.nextElementSibling;
  const isOpen = menu.classList.contains("show");
  document
    .querySelectorAll(".action-menu.show")
    .forEach((m) => m.classList.remove("show"));
  if (!isOpen) menu.classList.add("show");
}

function editTransaction(id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;

  document.querySelectorAll(".action-menu.show").forEach((m) => m.classList.remove("show"));

  if (tx.type === "income") {
    editingIncomeId = id;
    document.getElementById("incomeAmount").value = tx.amount;
    document.getElementById("incomeCategory").value = tx.category.toLowerCase();
    document.getElementById("incomeDescription").value = tx.description || "";
    document.getElementById("incomeDate").value = tx.date;
    openIncomeModal();
    editingIncomeId = id; // openIncomeModal resets this, so set again after
    setTitle("income", "Edit");
  } else {
    editingExpenseId = id;
    document.getElementById("expenseAmount").value = Math.abs(tx.amount);
    document.getElementById("expenseCategory").value = tx.category.toLowerCase();
    document.getElementById("expenseDescription").value = tx.description || "";
    document.getElementById("expenseDate").value = tx.date;
    openExpenseModal();
    editingExpenseId = id; // openExpenseModal resets this, so set again after
    setTitle("expense", "Edit");
  }
}

function deleteTransaction(id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;

  if (!confirm("Delete this transaction?")) return;

  if (tx.type === "income") {
    monthlyIncome -= tx.amount;
  } else {
    monthlyExpenses -= Math.abs(tx.amount);
  }

  transactions = transactions.filter((t) => t.id !== id);

  saveToLocalStorage();
  updateDashboard();
  updateTransactionTable();
  populateCategoryFilter();
  showNotification("Transaction deleted", "error");
}

// ---- New: Local Storage persistence ----
function saveToLocalStorage() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
  localStorage.setItem("monthlyIncome", monthlyIncome);
  localStorage.setItem("monthlyExpenses", monthlyExpenses);
}

function updateDashboard() {
  document.querySelector(".income-amount").textContent = rupees(monthlyIncome);
  document.querySelector(".expense-amount").textContent = rupees(monthlyExpenses);
  document.querySelector(".balance-amount").textContent = rupees(monthlyIncome - monthlyExpenses);

  let spendingLimit = 12645;
  const usedAmount = monthlyExpenses;
  const percentage = (usedAmount / spendingLimit) * 100;
  document.querySelector(".spending-limit").textContent =
    rupees(Math.max(spendingLimit - usedAmount, 0));
  document.querySelector(".progress-fill").style.width =
    `${Math.min(percentage, 100)}%`;

  updateCategoryBreakdown();
}

// ---- New: category-based filtering ----
function populateCategoryFilter() {
  const select = document.getElementById("categoryFilter");
  if (!select) return;

  const currentValue = select.value || "all";
  const categories = [...new Set(transactions.map((t) => t.category))];

  select.innerHTML = '<option value="all">All Categories</option>';
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });

  select.value = categories.includes(currentValue) ? currentValue : "all";
}

function updateTransactionTable() {
  const tbody = document.querySelector(".transactions-table tbody");
  tbody.innerHTML = "";

  const filterSelect = document.getElementById("categoryFilter");
  const activeFilter = filterSelect ? filterSelect.value : "all";

  const filtered =
    activeFilter && activeFilter !== "all"
      ? transactions.filter((t) => t.category === activeFilter)
      : transactions;

  // fixed: was slicing "transaction" (undefined) instead of "transactions"
  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const recentTransactions = showAll ? sorted : sorted.slice(0, 10);
  const more = document.getElementById("showMore");
  more.hidden = sorted.length <= 10;
  more.textContent = showAll ? "Show fewer" : `Show all ${sorted.length}`;
  more.onclick = () => { showAll = !showAll; updateTransactionTable(); };

  recentTransactions.forEach((tx) => {
    const row = document.createElement("tr");
    // fixed: was reading "transaction.date" etc (the whole array) on every
    // row instead of the current "tx" -> every row showed the same values
    const formattedDate = new Date(tx.date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const amountDisplay = (tx.amount > 0 ? "+" : "") + rupees(tx.amount);
    const details = [tx.description, tx.payment, tx.note].filter(Boolean).map(esc).join(", ");

    row.innerHTML = `<td>${formattedDate}</td>
                     <td>${esc(tx.category)}<small class="details">${details}</small></td>
                     <td style="color: ${tx.amount > 0 ? "#10b981" : "#ef4444"}">${amountDisplay}</td>
                     <td><span class="status-success">${esc(tx.status)}</span></td>
                     <td>
                        <div class="action-wrap">
                          <button class="action-btn" onclick="toggleActionMenu(this)"><i class="fas fa-ellipsis-h"></i></button>
                          <div class="action-menu">
                            <button class="action-menu-item" onclick="editTransaction(${tx.id})"><i class="fas fa-pen"></i> Edit</button>
                            <button class="action-menu-item delete" onclick="deleteTransaction(${tx.id})"><i class="fas fa-trash"></i> Delete</button>
                          </div>
                        </div>
                     </td>`;
    tbody.appendChild(row);
  });

  if (recentTransactions.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `<td colspan="5" style="text-align:center; color:#6b7280; padding: 2rem;">No transactions found</td>`;
    tbody.appendChild(emptyRow);
  }
}

// ---- New: category breakdown for the "All Expense" card ----
function updateCategoryBreakdown() {
  const list = document.getElementById("categoryBreakdownList");
  if (!list) return;

  const expenseTx = transactions.filter((t) => t.type === "expense");
  const totals = {};
  expenseTx.forEach((t) => {
    totals[t.category] = (totals[t.category] || 0) + Math.abs(t.amount);
  });

  const dotClasses = [
    "dot-food",
    "dot-entertainment",
    "dot-shopping",
    "dot-investment",
    "dot-transport",
    "dot-utilities",
    "dot-other",
  ];

  const entries = Object.entries(totals);
  list.innerHTML = "";

  if (entries.length === 0) {
    list.innerHTML = `<li class="expense-category"><span>No expenses yet</span></li>`;
  } else {
    entries.forEach(([category, total], i) => {
      const li = document.createElement("li");
      li.className = "expense-category";
      li.innerHTML = `<div class="category-info">
                         <div class="category-dot ${dotClasses[i % dotClasses.length]}"></div>
                         <span>${esc(category)}</span>
                       </div>
                       <span>${rupees(total)}</span>`;
      list.appendChild(li);
    });
  }

  const totalExpensesEl = document.querySelector(".total-expenses");
  if (totalExpensesEl) {
    const grandTotal = entries.reduce((sum, [, v]) => sum + v, 0);
    totalExpensesEl.textContent = rupees(grandTotal);
  }
}

function showNotification(message, type = "success") {
  const notification = document.createElement("div");
  notification.style.cssText = `
    position: fixed;
    top: 2rem;
    right: 2rem;
    color: white;
    padding: 1rem 1.5rem;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    z-index: 1001;
    animation: slideInRight 0.3s ease;
    background: ${type === "success" ? "#10b981" : "#ef4444"};`;

  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = "slideOutRight 0.3s ease";
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 300);
  }, 3000);
}

const style = document.createElement("style");
style.textContent = `@keyframes slideInRight{
    from{transform: translateX(100%); opacity: 0;}
    to{transform: translateX(0); opacity: 1;}
}


@keyframes slideOutRight{
    from{transform: translateX(0); opacity: 1;}
    to{transform: translateX(100%); opacity: 0;}
}`;

document.head.appendChild(style);

document.addEventListener("DOMContentLoaded", function () {
  populateCategoryFilter();
  updateTransactionTable();
  updateDashboard();

  const filterSelect = document.getElementById("categoryFilter");
  if (filterSelect) {
    filterSelect.addEventListener("change", updateTransactionTable);
  }
});