// ReceiptOps core logic. Pure functions, no DOM, no storage.
// All money is stored as integer pesewas (100 pesewas = GH₵1).

export const METHODS = [
  { id: "cash", label: "Cash", short: "Cash", electronic: false },
  { id: "mtn", label: "MTN MoMo", short: "MTN MoMo", electronic: true },
  { id: "telecel", label: "Telecel Cash", short: "Telecel", electronic: true },
  { id: "at", label: "AT Money", short: "AT Money", electronic: true },
  { id: "bank", label: "Bank transfer", short: "Bank", electronic: true },
];

export const EXPENSE_CATEGORIES = [
  "Stock",
  "Rent",
  "Transport",
  "Utilities",
  "Staff",
  "Marketing",
  "Fees and charges",
  "Other",
];

export function methodLabel(id) {
  const found = METHODS.find((m) => m.id === id);
  return found ? found.label : id;
}

export function isElectronicMethod(id) {
  const found = METHODS.find((m) => m.id === id);
  return Boolean(found && found.electronic);
}

// ---------- Money ----------

// Lenient parsing: "1,250.50", "GH₵ 40", "40.5" all work. Returns null if invalid.
export function parseMoneyToPesewas(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  const cleaned = String(input).replace(/GH₵|GHS|,/gi, "").trim();
  if (cleaned === "") return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const negative = cleaned.startsWith("-");
  const [whole, fraction = ""] = cleaned.replace("-", "").split(".");
  const pesewas = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return negative ? -pesewas : pesewas;
}

const ghsFormatter = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatGHS(pesewas) {
  const value = (Number(pesewas) || 0) / 100;
  // Intl gives "GH₵1,234.50" in en-GH; normalise any "GHS" fallback.
  return ghsFormatter.format(value).replace(/^GHS\s?/, "GH₵");
}

export function pesewasToInput(pesewas) {
  return ((Number(pesewas) || 0) / 100).toFixed(2);
}

// ---------- Dates and months ----------

export function monthKeyOf(dateString) {
  return String(dateString || "").slice(0, 7);
}

export function currentMonthKey(today = new Date()) {
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function inMonth(dateString, monthKey) {
  return monthKeyOf(dateString) === monthKey;
}

export function monthLabel(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-GH", {
    month: "long",
    year: "numeric",
  });
}

export function formatDate(dateString) {
  const [y, m, d] = String(dateString || "").split("-").map(Number);
  if (!y || !m || !d) return dateString || "";
  return new Date(y, m - 1, d).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

// Ghana numbers: 024 123 4567, 0241234567, +233 24 123 4567. Optional field.
export function isValidGhanaPhone(value) {
  const digits = String(value || "").replace(/[\s()-]/g, "");
  if (digits === "") return true;
  return /^(\+233|233|0)\d{9}$/.test(digits);
}

export function formatPhone(value) {
  const digits = String(value || "").replace(/[\s()-]/g, "");
  const local = digits.startsWith("+233")
    ? "0" + digits.slice(4)
    : digits.startsWith("233") && digits.length === 12
      ? "0" + digits.slice(3)
      : digits;
  if (/^0\d{9}$/.test(local)) {
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return value || "";
}

// ---------- Receipts ----------

export function receiptTotals(receipt) {
  const items = Array.isArray(receipt.items) ? receipt.items : [];
  const subtotalPesewas = items.reduce(
    (sum, item) => sum + Math.round((Number(item.qty) || 0) * (Number(item.unitPesewas) || 0)),
    0,
  );
  const discountPesewas = Math.min(
    Math.max(0, Number(receipt.discountPesewas) || 0),
    subtotalPesewas,
  );
  const taxablePesewas = subtotalPesewas - discountPesewas;
  const taxRate = Number(receipt.taxRatePercent) || 0;
  const taxPesewas = Math.round((taxablePesewas * taxRate) / 100);
  return {
    subtotalPesewas,
    discountPesewas,
    taxPesewas,
    taxRatePercent: taxRate,
    totalPesewas: taxablePesewas + taxPesewas,
  };
}

export function receiptPaidPesewas(receipt, payments) {
  return payments
    .filter((p) => p.receiptId === receipt.id)
    .reduce((sum, p) => sum + (Number(p.amountPesewas) || 0), 0);
}

export function receiptBalancePesewas(receipt, payments) {
  return receiptTotals(receipt).totalPesewas - receiptPaidPesewas(receipt, payments);
}

// Status is derived from payments so it can never drift from the money.
export function receiptStatus(receipt, payments) {
  const total = receiptTotals(receipt).totalPesewas;
  const paid = receiptPaidPesewas(receipt, payments);
  if (paid <= 0) return "unpaid";
  if (paid < total) return "partial";
  if (paid > total) return "overpaid";
  return "paid";
}

export function statusLabel(status) {
  return { paid: "Paid", partial: "Part paid", unpaid: "Unpaid", overpaid: "Overpaid" }[status] || status;
}

export function nextReceiptNumber(receipts, dateString) {
  const year = String(dateString || "").slice(0, 4) || String(new Date().getFullYear());
  const prefix = `RCP-${year}-`;
  let max = 0;
  for (const receipt of receipts) {
    if (receipt.number && receipt.number.startsWith(prefix)) {
      const n = Number(receipt.number.slice(prefix.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export function validateReceiptDraft(draft) {
  const errors = {};
  if (!String(draft.customer || "").trim()) errors.customer = "Enter the customer name.";
  if (!isValidDateString(draft.date)) errors.date = "Enter a valid date.";
  if (!isValidGhanaPhone(draft.phone)) {
    errors.phone = "Use a Ghana number like 024 123 4567, or leave it blank.";
  }
  const items = (draft.items || []).filter(
    (item) => String(item.description || "").trim() || item.unitPesewas,
  );
  if (items.length === 0) errors.items = "Add at least one item.";
  items.forEach((item, index) => {
    if (!String(item.description || "").trim()) {
      errors[`item-${index}`] = "Describe each item.";
    } else if (!(Number(item.qty) > 0)) {
      errors[`item-${index}`] = "Quantity must be more than zero.";
    } else if (!((Number(item.unitPesewas) || 0) > 0)) {
      errors[`item-${index}`] = "Unit price must be more than zero.";
    }
  });
  const totals = receiptTotals(draft);
  if ((Number(draft.discountPesewas) || 0) > totals.subtotalPesewas) {
    errors.discount = "Discount cannot be more than the subtotal.";
  }
  if (draft.amountPaidPesewas !== undefined && draft.amountPaidPesewas !== null) {
    if ((Number(draft.amountPaidPesewas) || 0) < 0) {
      errors.amountPaid = "Amount paid cannot be negative.";
    }
  }
  return errors;
}

export function validateExpenseDraft(draft) {
  const errors = {};
  if (!isValidDateString(draft.date)) errors.date = "Enter a valid date.";
  if (!EXPENSE_CATEGORIES.includes(draft.category)) errors.category = "Choose a category.";
  if (!((Number(draft.amountPesewas) || 0) > 0)) {
    errors.amount = "Enter an amount more than zero.";
  }
  return errors;
}

export function validatePaymentDraft(draft) {
  const errors = {};
  if (!isValidDateString(draft.date)) errors.date = "Enter a valid date.";
  if (!isElectronicMethod(draft.method)) {
    errors.method = "Choose MTN MoMo, Telecel Cash, AT Money or bank transfer.";
  }
  if (!((Number(draft.amountPesewas) || 0) > 0)) {
    errors.amount = "Enter an amount more than zero.";
  }
  return errors;
}

// ---------- Filtering and search ----------

export function filterReceipts(receipts, payments, filters = {}) {
  const query = String(filters.query || "").trim().toLowerCase();
  return receipts
    .filter((r) => !filters.month || inMonth(r.date, filters.month))
    .filter((r) => !filters.method || r.method === filters.method)
    .filter((r) => !filters.status || receiptStatus(r, payments) === filters.status)
    .filter((r) => {
      if (!query) return true;
      const haystack = [r.number, r.customer, r.phone, formatPhone(r.phone)]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.number.localeCompare(a.number)));
}

export function filterExpenses(expenses, filters = {}) {
  const query = String(filters.query || "").trim().toLowerCase();
  return expenses
    .filter((e) => !filters.month || inMonth(e.date, filters.month))
    .filter((e) => !filters.category || e.category === filters.category)
    .filter((e) => {
      if (!query) return true;
      return [e.vendor, e.note, e.reference, e.category].join(" ").toLowerCase().includes(query);
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

// ---------- Dashboard and month end ----------

export function dashboardStats(state, monthKey) {
  const receipts = state.receipts.filter((r) => inMonth(r.date, monthKey));
  const expenses = state.expenses.filter((e) => inMonth(e.date, monthKey));
  const payments = state.payments.filter((p) => inMonth(p.date, monthKey));
  const salesPesewas = receipts.reduce((s, r) => s + receiptTotals(r).totalPesewas, 0);
  const collectedPesewas = payments.reduce((s, p) => s + (Number(p.amountPesewas) || 0), 0);
  const expensesPesewas = expenses.reduce((s, e) => s + (Number(e.amountPesewas) || 0), 0);
  const outstandingPesewas = receipts.reduce(
    (s, r) => s + Math.max(0, receiptBalancePesewas(r, state.payments)),
    0,
  );
  const awaiting = state.payments.filter(
    (p) => isElectronicMethod(p.method) && !p.reconciled && inMonth(p.date, monthKey),
  );
  return {
    salesPesewas,
    collectedPesewas,
    expensesPesewas,
    netPesewas: collectedPesewas - expensesPesewas,
    outstandingPesewas,
    receiptCount: receipts.length,
    expenseCount: expenses.length,
    awaitingCount: awaiting.length,
    awaitingPesewas: awaiting.reduce((s, p) => s + (Number(p.amountPesewas) || 0), 0),
  };
}

// Sales grouped into weeks of the month (days 1-7, 8-14, and so on).
export function weeklySales(state, monthKey) {
  const buckets = [
    { label: "Week 1", days: "1 to 7", totalPesewas: 0 },
    { label: "Week 2", days: "8 to 14", totalPesewas: 0 },
    { label: "Week 3", days: "15 to 21", totalPesewas: 0 },
    { label: "Week 4", days: "22 to end", totalPesewas: 0 },
  ];
  for (const receipt of state.receipts) {
    if (!inMonth(receipt.date, monthKey)) continue;
    const day = Number(receipt.date.slice(8, 10));
    const index = Math.min(3, Math.floor((day - 1) / 7));
    buckets[index].totalPesewas += receiptTotals(receipt).totalPesewas;
  }
  return buckets;
}

export function monthEndSummary(state, monthKey) {
  const stats = dashboardStats(state, monthKey);
  const byMethod = METHODS.map((method) => {
    const sales = state.receipts
      .filter((r) => inMonth(r.date, monthKey) && r.method === method.id)
      .reduce((s, r) => s + receiptTotals(r).totalPesewas, 0);
    const collected = state.payments
      .filter((p) => inMonth(p.date, monthKey) && p.method === method.id)
      .reduce((s, p) => s + (Number(p.amountPesewas) || 0), 0);
    return { method: method.id, label: method.label, salesPesewas: sales, collectedPesewas: collected };
  });
  const byCategory = EXPENSE_CATEGORIES.map((category) => ({
    category,
    totalPesewas: state.expenses
      .filter((e) => inMonth(e.date, monthKey) && e.category === category)
      .reduce((s, e) => s + (Number(e.amountPesewas) || 0), 0),
  })).filter((row) => row.totalPesewas > 0);
  const outstanding = state.receipts
    .filter((r) => inMonth(r.date, monthKey))
    .map((r) => ({ receipt: r, balancePesewas: receiptBalancePesewas(r, state.payments) }))
    .filter((row) => row.balancePesewas > 0)
    .sort((a, b) => b.balancePesewas - a.balancePesewas);
  return { stats, byMethod, byCategory, outstanding };
}

// ---------- Reconciliation ----------

// One flag per recorded electronic payment, compared with its receipt.
export function paymentFlag(payment, receipts, payments) {
  if (!payment.receiptId) return "unmatched";
  const receipt = receipts.find((r) => r.id === payment.receiptId);
  if (!receipt) return "unmatched";
  const total = receiptTotals(receipt).totalPesewas;
  const paidTotal = receiptPaidPesewas(receipt, payments);
  if (paidTotal > total) return "overpaid";
  if (paidTotal < total) return "partial";
  return "matched";
}

export function flagLabel(flag) {
  return {
    matched: "Matched",
    partial: "Part paid",
    overpaid: "Overpaid",
    unmatched: "No receipt",
  }[flag] || flag;
}

export function reconciliationRows(state, monthKey) {
  return state.payments
    .filter((p) => isElectronicMethod(p.method) && inMonth(p.date, monthKey))
    .map((payment) => {
      const receipt = state.receipts.find((r) => r.id === payment.receiptId) || null;
      return {
        payment,
        receipt,
        flag: paymentFlag(payment, state.receipts, state.payments),
        expectedPesewas: receipt ? receiptTotals(receipt).totalPesewas : 0,
        differencePesewas: receipt
          ? receiptPaidPesewas(receipt, state.payments) - receiptTotals(receipt).totalPesewas
          : Number(payment.amountPesewas) || 0,
      };
    })
    .sort((a, b) => (a.payment.date < b.payment.date ? 1 : -1));
}

export function reconciliationSummary(state, monthKey) {
  const rows = reconciliationRows(state, monthKey);
  // Expected: what electronic receipts in the month should bring in.
  const expectedPesewas = state.receipts
    .filter((r) => inMonth(r.date, monthKey) && isElectronicMethod(r.method))
    .reduce((s, r) => s + receiptTotals(r).totalPesewas, 0);
  const recordedPesewas = rows.reduce((s, row) => s + (Number(row.payment.amountPesewas) || 0), 0);
  const reconciledPesewas = rows
    .filter((row) => row.payment.reconciled)
    .reduce((s, row) => s + (Number(row.payment.amountPesewas) || 0), 0);
  return {
    expectedPesewas,
    recordedPesewas,
    reconciledPesewas,
    unreconciledPesewas: recordedPesewas - reconciledPesewas,
    differencePesewas: recordedPesewas - expectedPesewas,
    awaitingCount: rows.filter((row) => !row.payment.reconciled).length,
    flaggedCount: rows.filter((row) => row.flag !== "matched").length,
  };
}

// ---------- CSV ----------

export function escapeCsv(value) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows) {
  return rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n") + "\r\n";
}

function cedis(pesewas) {
  return ((Number(pesewas) || 0) / 100).toFixed(2);
}

export function receiptsCsv(state, monthKey) {
  const rows = [[
    "Receipt", "Date", "Customer", "Phone", "Items", "Subtotal (GH₵)",
    "Discount (GH₵)", "Tax (GH₵)", "Total (GH₵)", "Paid (GH₵)",
    "Balance (GH₵)", "Method", "Status",
  ]];
  const receipts = filterReceipts(state.receipts, state.payments, { month: monthKey })
    .slice()
    .reverse();
  for (const receipt of receipts) {
    const totals = receiptTotals(receipt);
    rows.push([
      receipt.number,
      receipt.date,
      receipt.customer,
      formatPhone(receipt.phone),
      receipt.items.map((i) => `${i.qty} x ${i.description}`).join("; "),
      cedis(totals.subtotalPesewas),
      cedis(totals.discountPesewas),
      cedis(totals.taxPesewas),
      cedis(totals.totalPesewas),
      cedis(receiptPaidPesewas(receipt, state.payments)),
      cedis(receiptBalancePesewas(receipt, state.payments)),
      methodLabel(receipt.method),
      statusLabel(receiptStatus(receipt, state.payments)),
    ]);
  }
  return toCsv(rows);
}

export function expensesCsv(state, monthKey) {
  const rows = [["Date", "Category", "Paid to", "Amount (GH₵)", "Method", "Reference", "Note"]];
  const expenses = filterExpenses(state.expenses, { month: monthKey }).slice().reverse();
  for (const expense of expenses) {
    rows.push([
      expense.date,
      expense.category,
      expense.vendor || "",
      cedis(expense.amountPesewas),
      methodLabel(expense.method),
      expense.reference || "",
      expense.note || "",
    ]);
  }
  return toCsv(rows);
}

export function summaryCsv(state, monthKey) {
  const { stats, byMethod, byCategory } = monthEndSummary(state, monthKey);
  const rows = [
    ["ReceiptOps month-end summary", monthLabel(monthKey)],
    ["Business", state.business.name],
    [],
    ["Measure", "Amount (GH₵)"],
    ["Sales invoiced", cedis(stats.salesPesewas)],
    ["Money collected", cedis(stats.collectedPesewas)],
    ["Expenses", cedis(stats.expensesPesewas)],
    ["Net cash (collected minus expenses)", cedis(stats.netPesewas)],
    ["Still owed by customers", cedis(stats.outstandingPesewas)],
    [],
    ["Payment method", "Sales (GH₵)", "Collected (GH₵)"],
    ...byMethod.map((row) => [row.label, cedis(row.salesPesewas), cedis(row.collectedPesewas)]),
    [],
    ["Expense category", "Amount (GH₵)"],
    ...byCategory.map((row) => [row.category, cedis(row.totalPesewas)]),
  ];
  return toCsv(rows);
}

// ---------- State shape ----------

export function emptyState() {
  return {
    version: 1,
    sample: false,
    business: { name: "My business", phone: "", location: "", taxRatePercent: 0 },
    receipts: [],
    expenses: [],
    payments: [],
  };
}

export function isValidState(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      value.business &&
      Array.isArray(value.receipts) &&
      Array.isArray(value.expenses) &&
      Array.isArray(value.payments),
  );
}

export function makeId(prefix) {
  const random =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}
