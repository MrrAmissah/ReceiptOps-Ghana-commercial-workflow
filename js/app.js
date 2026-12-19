import {
  METHODS,
  EXPENSE_CATEGORIES,
  methodLabel,
  isElectronicMethod,
  parseMoneyToPesewas,
  formatGHS,
  pesewasToInput,
  currentMonthKey,
  monthLabel,
  formatDate,
  formatPhone,
  receiptTotals,
  receiptPaidPesewas,
  receiptBalancePesewas,
  receiptStatus,
  statusLabel,
  nextReceiptNumber,
  validateReceiptDraft,
  validateExpenseDraft,
  validatePaymentDraft,
  filterReceipts,
  filterExpenses,
  dashboardStats,
  weeklySales,
  monthEndSummary,
  reconciliationRows,
  reconciliationSummary,
  flagLabel,
  receiptsCsv,
  expensesCsv,
  summaryCsv,
  emptyState,
  isValidState,
  makeId,
} from "./core.js";
import { sampleState } from "./sample.js";

const STORAGE_KEY = "receiptops-v1";

// ---------- State ----------

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
    }
  } catch {
    // Corrupt storage falls through to sample data rather than a dead page.
  }
  const fresh = sampleState();
  saveState(fresh);
  return fresh;
}

function saveState(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    showToast("Storage is full or blocked. Export a backup from Month end.");
  }
}

let state = loadState();
let selectedMonth = currentMonthKey();
const filters = {
  receipts: { query: "", status: "", method: "" },
  expenses: { query: "", category: "" },
};

function commit(message, undoSnapshot) {
  saveState(state);
  render();
  if (message) showToast(message, undoSnapshot);
}

// ---------- Small helpers ----------

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function todayString() {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

let toastTimer = null;
function showToast(message, undoSnapshot) {
  const toast = document.getElementById("toast");
  toast.innerHTML = `<span>${esc(message)}</span>${
    undoSnapshot ? '<button type="button" id="toast-undo">Undo</button>' : ""
  }`;
  toast.classList.add("show");
  if (undoSnapshot) {
    document.getElementById("toast-undo").addEventListener("click", () => {
      state = undoSnapshot;
      saveState(state);
      hideToast();
      render();
    });
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000);
}

function hideToast() {
  document.getElementById("toast").classList.remove("show");
}

function download(filename, content, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function snapshot() {
  return JSON.parse(JSON.stringify(state));
}

// ---------- Routing ----------

const ROUTES = ["dashboard", "receipts", "expenses", "reconciliation", "month-end"];

function currentRoute() {
  const route = location.hash.replace(/^#\//, "").split("?")[0];
  return ROUTES.includes(route) ? route : "dashboard";
}

window.addEventListener("hashchange", () => {
  render();
  document.getElementById("main").focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

// ---------- Chrome (top bar, counts, folio) ----------


function renderChrome() {
  const route = currentRoute();
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === route) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const stats = dashboardStats(state, selectedMonth);
  document.getElementById("nav-reconcile-count").textContent = stats.awaitingCount || "";
  const [year, month] = selectedMonth.split("-");
  const monthShort = new Date(Number(year), Number(month) - 1, 1)
    .toLocaleDateString("en-GH", { month: "short" });
  document.getElementById("folio").innerHTML =
    `folio<span>${Number(month)}</span>${monthShort}<br>${year}`;
}

// Figure without the currency mark, for ruled columns headed GH₵.
function amt(pesewas) {
  return formatGHS(pesewas).replace(/^-GH₵/, "−").replace(/^GH₵/, "");
}

function acctRow(label, pesewas, cls = "", labelCls = "") {
  return `<div class="row ${cls}"><span class="${labelCls}">${label}</span><span class="dots"></span><span class="amt">${amt(pesewas)}</span></div>`;
}

function stampFor(status) {
  return `<span class="stamp ${status}">${statusLabel(status)}</span>`;
}

function pageHead(titleHtml, sub, actionsHtml = "") {
  return `
    <div class="head">
      <div>
        <h1>${titleHtml}</h1>
        <p class="sub">${sub}</p>
        ${
          state.sample
            ? `<p class="sample-line">Sample shop. <button type="button" data-action="start-fresh">Start with my own business</button></p>`
            : ""
        }
      </div>
      <div class="actions">
        <div class="month-picker">
          <label for="month-input">Month</label><input type="month" id="month-input" value="${selectedMonth}">
        </div>
        ${actionsHtml}
      </div>
    </div>
    <div class="thickrule"></div>`;
}

function shortDate(dateString) {
  return formatDate(dateString).replace(/ \d{4}$/, "");
}

function receiptWhat(receipt) {
  const first = receipt.items[0];
  const extra = receipt.items.length > 1 ? ` and ${receipt.items.length - 1} more` : "";
  return `${first ? first.description : "Sale"}${extra} · No. ${receipt.number.slice(-4)} · ${methodLabel(receipt.method)}`;
}

// ---------- Dashboard ----------


function dashboardView() {
  const stats = dashboardStats(state, selectedMonth);
  const weeks = weeklySales(state, selectedMonth);
  const peak = Math.max(...weeks.map((w) => w.totalPesewas), 0);
  const monthReceipts = filterReceipts(state.receipts, state.payments, { month: selectedMonth });
  const recent = monthReceipts.slice(0, 4);
  const summary = monthEndSummary(state, selectedMonth);
  const hasData = stats.receiptCount > 0 || stats.expenseCount > 0;
  const latest = monthReceipts.find((r) => receiptBalancePesewas(r, state.payments) <= 0) || monthReceipts[0] || null;

  const stubCopy = latest
    ? (() => {
        const totals = receiptTotals(latest);
        const paid = receiptPaidPesewas(latest, state.payments);
        const balance = totals.totalPesewas - paid;
        const status = receiptStatus(latest, state.payments);
        const lastPayment = state.payments
          .filter((pay) => pay.receiptId === latest.id)
          .slice(-1)[0];
        return `
      <h3>Receipt copy, tear off</h3>
      <div class="shop">${esc(state.business.name)}</div>
      <p class="meta">${esc(latest.number)} · ${formatDate(latest.date)}<br>${esc(latest.customer)}</p>
      <div class="items">
        ${latest.items
          .map(
            (item) => `<div class="row"><span>${esc(item.description)}</span><span class="qty">${esc(item.qty)}×${amt(item.unitPesewas).replace(/\.00$/, "")}</span><span class="dots"></span><span class="line-amt">${amt(Math.round(item.qty * item.unitPesewas))}</span></div>`,
          )
          .join("")}
        ${totals.discountPesewas > 0 ? `<div class="row"><span>Discount</span><span class="dots"></span><span class="line-amt">−${amt(totals.discountPesewas)}</span></div>` : ""}
        ${totals.taxPesewas > 0 ? `<div class="row"><span>Tax ${esc(totals.taxRatePercent)}%</span><span class="dots"></span><span class="line-amt">${amt(totals.taxPesewas)}</span></div>` : ""}
      </div>
      <div class="grand"><span>Total</span><span class="amt">${formatGHS(totals.totalPesewas)}</span></div>
      ${
        paid > 0
          ? `<p class="paidline"><span>Paid, ${esc(methodLabel(latest.method).toLowerCase())}${lastPayment && lastPayment.reference ? `<br>ref ${esc(lastPayment.reference)}` : ""}</span><span>${amt(paid)}</span></p>`
          : `<p class="paidline"><span>Nothing paid yet</span><span>${amt(0)}</span></p>`
      }
      ${
        balance < 0
          ? `<p class="over">${formatGHS(Math.abs(balance))} overpaid, kept as credit.</p>`
          : balance > 0
            ? `<p class="over">${formatGHS(balance)} still owed.</p>`
            : ""
      }
      <span class="stamp big ${status}">${statusLabel(status)}</span>
      <div class="tear"><span>TEAR HERE</span></div>`;
      })()
    : `<h3>Receipt copy, tear off</h3>
       <p class="quiet">No receipt issued this month yet.</p>
       <div class="tear"><span>TEAR HERE</span></div>`;

  return `
  <div class="page-grid">
    <div class="page-main">
      ${pageHead(
        esc(state.business.name),
        `Day book for ${esc(monthLabel(selectedMonth))}${state.business.location ? `, ${esc(state.business.location.replace(/ \(sample\)$/, ""))}` : ""}.`,
        `<button type="button" class="btn" data-action="new-receipt">+ New receipt</button>
         <button type="button" class="btn-text quiet-action" data-action="new-expense">Record expense</button>`,
      )}
      ${
        !hasData
          ? `<div class="empty">
               <h3>A blank page for ${esc(monthLabel(selectedMonth))}</h3>
               <p>Issue your first receipt and the day book starts keeping score.</p>
               <button type="button" class="btn" data-action="new-receipt">New receipt</button>
             </div>`
          : `
      <div class="account-wrap">
        <section aria-label="Month summary">
          <h2>The month so far, <span class="note">ruled off</span></h2>
          <div class="acct">
            <div class="row head-row"><span></span><span class="dots" style="border:none"></span><span class="amt">GH₵</span></div>
            ${acctRow(`Sales invoiced (${stats.receiptCount} receipt${stats.receiptCount === 1 ? "" : "s"})`, stats.salesPesewas)}
            ${acctRow("Money collected", stats.collectedPesewas, "carbon")}
            <div class="row redink"><span>Expenses paid (${stats.expenseCount} entr${stats.expenseCount === 1 ? "y" : "ies"})</span><span class="dots"></span><span class="amt">(${amt(stats.expensesPesewas)})</span></div>
            <div class="row total"><span class="lbl">Net cash in hand</span><span class="dots"></span><span class="amt">${amt(stats.netPesewas)}</span></div>
          </div>
        </section>
        <section aria-label="Sales by week">
          <h2>Sales by week</h2>
          <div class="acct week-tally">
            ${weeks
              .map(
                (week) => `<div class="row ${week.totalPesewas === peak && peak > 0 ? "peak" : ""}"><span>${week.label}</span><span class="dots"></span><span class="amt">${amt(week.totalPesewas)}</span></div>`,
              )
              .join("")}
          </div>
        </section>
      </div>

      <section class="section" aria-labelledby="recent-heading">
        <div class="section-head">
          <h2 id="recent-heading">Latest entries</h2>
          <a href="#/receipts">all ${stats.receiptCount} receipts</a>
        </div>
        ${receiptsTable(recent, { compact: true })}
      </section>`
      }
    </div>

    <aside class="stub" aria-label="Receipt copy and balances">
      ${stubCopy}
      <section>
        <h3>Still owed to the shop</h3>
        ${
          summary.outstanding.length === 0
            ? `<p class="quiet">Every customer has settled.</p>`
            : `${summary.outstanding
                .slice(0, 4)
                .map(
                  (row) => `<div class="owedrow"><span>${esc(row.receipt.customer)}<small>${receiptStatus(row.receipt, state.payments) === "partial" ? "part paid" : "nothing paid yet"} · ${shortDate(row.receipt.date)}</small></span><span class="amt">${amt(row.balancePesewas)}</span></div>`,
                )
                .join("")}
               <div class="owedtotal"><span>Total owed</span><span class="amt">${formatGHS(stats.outstandingPesewas)}</span></div>`
        }
      </section>
      <section>
        <h3>Waiting on the statement</h3>
        ${
          stats.awaitingCount > 0
            ? `<p class="recon"><b>${formatGHS(stats.awaitingPesewas)}</b> · ${stats.awaitingCount} payment${stats.awaitingCount === 1 ? "" : "s"} not ticked off.</p>
               <a class="btn carbon-btn" href="#/reconciliation">Check the statement</a>`
            : `<p class="recon">Nothing waiting.</p>
               <a class="btn carbon-btn" href="#/month-end">Rule off the month</a>`
        }
      </section>
    </aside>
  </div>`;
}


function receiptsTable(receipts, { compact = false } = {}) {
  if (receipts.length === 0) {
    return `<div class="empty">
      <h3>No entries match</h3>
      <p>Try a different search or filter.</p>
      <button type="button" class="btn" data-action="new-receipt">New receipt</button>
    </div>`;
  }
  const total = receipts.reduce((s, r) => s + receiptTotals(r).totalPesewas, 0);
  return `
    <div class="table-wrap">
      <table class="data">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Customer</th>
            <th scope="col" class="num hide-mobile">Amount</th>
            <th scope="col" class="num hide-mobile">Collected</th>
            <th scope="col" class="num">Balance</th>
            <th scope="col"><span class="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          ${receipts
            .map((receipt) => {
              const totals = receiptTotals(receipt);
              const status = receiptStatus(receipt, state.payments);
              const paid = receiptPaidPesewas(receipt, state.payments);
              const balance = totals.totalPesewas - paid;
              return `
              <tr>
                <td class="date">${shortDate(receipt.date)}</td>
                <td>
                  <span class="cell-main">${esc(receipt.customer)}</span><br>
                  <span class="cell-sub">${esc(receiptWhat(receipt))}</span>
                  ${status !== "paid" ? `<br>${stampFor(status)}` : ""}
                </td>
                <td class="amt num hide-mobile">${amt(totals.totalPesewas)}</td>
                <td class="amt paid num hide-mobile">${paid > 0 ? amt(paid) : `<span class="nil">not yet</span>`}</td>
                <td class="amt num ${balance > 0 ? "bal" : ""}">${
                  balance > 0
                    ? amt(balance)
                    : balance < 0
                      ? `<span class="nil">${amt(Math.abs(balance))} over</span>`
                      : `<span class="nil">settled</span>`
                }</td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="btn-text" data-action="view-receipt" data-id="${receipt.id}">View copy</button>
                  </div>
                </td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
      ${
        compact
          ? ""
          : `<div class="table-foot">
               <span></span>
               <span class="foot-total">Total ${formatGHS(total)}</span>
             </div>`
      }
    </div>`;
}

// ---------- Receipts view ----------

function receiptsView() {
  const receipts = filterReceipts(state.receipts, state.payments, {
    month: selectedMonth,
    ...filters.receipts,
  });
  return `
  <div class="page">
    ${pageHead(
      "Receipts, entered",
      `Every sale for ${esc(monthLabel(selectedMonth))}.`,
      `<button type="button" class="btn" data-action="new-receipt">+ New receipt</button>`,
    )}
    <section class="section" aria-label="Receipt list">
      <form class="filters" id="receipt-filters">
        <div class="field grow">
          <label for="receipt-search">Search</label>
          <input type="search" id="receipt-search" placeholder="Customer, receipt number or phone"
                 value="${esc(filters.receipts.query)}" autocomplete="off">
        </div>
        <div class="field">
          <label for="receipt-status">Status</label>
          <select id="receipt-status">
            <option value="">All statuses</option>
            ${["paid", "partial", "unpaid", "overpaid"]
              .map(
                (s) =>
                  `<option value="${s}" ${filters.receipts.status === s ? "selected" : ""}>${statusLabel(s)}</option>`,
              )
              .join("")}
          </select>
        </div>
        <div class="field">
          <label for="receipt-method">Method</label>
          <select id="receipt-method">
            <option value="">All methods</option>
            ${METHODS.map(
              (m) =>
                `<option value="${m.id}" ${filters.receipts.method === m.id ? "selected" : ""}>${m.label}</option>`,
            ).join("")}
          </select>
        </div>
      </form>
      <div id="receipt-results">${receiptsTable(receipts)}</div>
    </section>
  </div>`;
}

// ---------- Expenses view ----------


function expensesTable(expenses) {
  if (expenses.length === 0) {
    return `<div class="empty">
      <h3>No expenses match</h3>
      <p>Record money out as it happens.</p>
      <button type="button" class="btn" data-action="new-expense">Record expense</button>
    </div>`;
  }
  const total = expenses.reduce((s, e) => s + e.amountPesewas, 0);
  return `
    <div class="table-wrap">
      <table class="data">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Money out</th>
            <th scope="col" class="hide-mobile">Paid by</th>
            <th scope="col" class="num">Amount</th>
            <th scope="col"><span class="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          ${expenses
            .map(
              (expense) => `
            <tr>
              <td class="date">${shortDate(expense.date)}</td>
              <td>
                <span class="cell-main">${esc(expense.category)}</span>
                ${expense.vendor ? `<br><span class="cell-sub">${esc(expense.vendor)}${expense.note ? ` · ${esc(expense.note)}` : ""}</span>` : expense.note ? `<br><span class="cell-sub">${esc(expense.note)}</span>` : ""}
                ${expense.reference ? `<br><span class="cell-sub mono">ref ${esc(expense.reference)}</span>` : ""}
              </td>
              <td class="hide-mobile"><span class="cell-sub" style="font-size:16px">${esc(methodLabel(expense.method))}</span></td>
              <td class="amt num" style="color:var(--red)">(${amt(expense.amountPesewas)})</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn-text" data-action="edit-expense" data-id="${expense.id}">Edit</button>
                  <button type="button" class="btn-text danger" data-action="delete-expense" data-id="${expense.id}">Delete</button>
                </div>
              </td>
            </tr>`,
            )
            .join("")}
        </tbody>
      </table>
      <div class="table-foot">
        <span></span>
        <span class="foot-total">Total out ${formatGHS(total)}</span>
      </div>
    </div>`;
}

function expensesView() {
  const expenses = filterExpenses(state.expenses, {
    month: selectedMonth,
    ...filters.expenses,
  });
  return `
  <div class="page">
    ${pageHead(
      "Money out, with a reason",
      `${esc(monthLabel(selectedMonth))}.`,
      `<button type="button" class="btn" data-action="new-expense">Record expense</button>`,
    )}
    <section class="section" aria-label="Expense list">
      <form class="filters" id="expense-filters">
        <div class="field grow">
          <label for="expense-search">Search</label>
          <input type="search" id="expense-search" placeholder="Category, paid to, note or reference"
                 value="${esc(filters.expenses.query)}" autocomplete="off">
        </div>
        <div class="field">
          <label for="expense-category">Category</label>
          <select id="expense-category">
            <option value="">All categories</option>
            ${EXPENSE_CATEGORIES.map(
              (c) =>
                `<option value="${esc(c)}" ${filters.expenses.category === c ? "selected" : ""}>${esc(c)}</option>`,
            ).join("")}
          </select>
        </div>
      </form>
      <div id="expense-results">${expensesTable(expenses)}</div>
    </section>
  </div>`;
}

// ---------- Reconciliation view ----------


function reconciliationView() {
  const summary = reconciliationSummary(state, selectedMonth);
  const rows = reconciliationRows(state, selectedMonth);
  return `
  <div class="page">
    ${pageHead(
      "Ticking off the statement",
      `Statement against receipts. Flags stay in red.`,
      `<button type="button" class="btn" data-action="new-payment">Add statement payment</button>`,
    )}

    <div class="account-wrap solo">
      <section aria-label="Reconciliation summary">
        <h2>The statement so far, <span class="note">in carbon blue</span></h2>
        <div class="acct">
          <div class="row head-row"><span></span><span class="dots" style="border:none"></span><span class="amt">GH₵</span></div>
          ${acctRow("Expected from electronic receipts", summary.expectedPesewas)}
          ${acctRow("Recorded on the statement", summary.recordedPesewas, "carbon")}
          <div class="row ${summary.differencePesewas === 0 ? "" : "redink"}"><span>Difference</span><span class="dots"></span><span class="amt">${summary.differencePesewas > 0 ? "+" : ""}${amt(summary.differencePesewas)}</span></div>
          <div class="row total"><span class="lbl">Ticked off</span><span class="dots"></span><span class="amt">${amt(summary.reconciledPesewas)}</span></div>
        </div>
      </section>
    </div>

    <section class="section" aria-labelledby="recon-heading">
      <div class="section-head">
        <h2 id="recon-heading">Electronic payments</h2>
        <p class="section-note">${summary.flaggedCount} flagged for attention</p>
      </div>
      ${
        rows.length === 0
          ? `<div class="empty">
               <h3>No electronic payments this month</h3>
               <p>MoMo and bank payments land here, ready to tick off.</p>
               <button type="button" class="btn" data-action="new-payment">Add statement payment</button>
             </div>`
          : `<div class="table-wrap">
              <table class="data">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Payment</th>
                    <th scope="col" class="hide-mobile">Against receipt</th>
                    <th scope="col">Check</th>
                    <th scope="col" class="num">Amount</th>
                    <th scope="col"><span class="visually-hidden">Tick off</span></th>
                  </tr>
                </thead>
                <tbody>
                  ${rows
                    .map(({ payment, receipt, flag, expectedPesewas, differencePesewas }) => `
                    <tr class="${payment.reconciled ? "ticked" : ""}">
                      <td class="date">${shortDate(payment.date)}</td>
                      <td>
                        <span class="cell-main">${esc(methodLabel(payment.method))}</span>
                        ${payment.reference ? `<br><span class="cell-sub mono">ref ${esc(payment.reference)}</span>` : ""}
                      </td>
                      <td class="hide-mobile">
                        ${
                          receipt
                            ? `<span class="cell-main" style="font-size:17.5px">${esc(receipt.customer)}</span><br>
                               <span class="cell-sub">${esc(receipt.number)}${expectedPesewas !== payment.amountPesewas ? ` · expected ${formatGHS(expectedPesewas)}` : ""}</span>`
                            : `<span class="flag-note">Not linked to a receipt yet</span>`
                        }
                      </td>
                      <td>
                        <span class="stamp ${flag}">${flagLabel(flag)}</span>
                        ${
                          flag === "partial"
                            ? `<br><span class="flag-note">${formatGHS(Math.abs(differencePesewas))} still owed</span>`
                            : flag === "overpaid"
                              ? `<br><span class="flag-note">${formatGHS(differencePesewas)} extra, keep as credit</span>`
                              : flag === "unmatched"
                                ? `<br><span class="flag-note">whose money is this?</span>`
                                : ""
                        }
                      </td>
                      <td class="amt paid num">${amt(payment.amountPesewas)}</td>
                      <td>
                        <div class="row-actions">
                          ${
                            !receipt
                              ? `<button type="button" class="btn-text" data-action="link-payment" data-id="${payment.id}">Link receipt</button>`
                              : ""
                          }
                          <button type="button" class="tick-btn" data-action="toggle-reconciled"
                                  data-id="${payment.id}" aria-pressed="${payment.reconciled}">
                            ${payment.reconciled ? "✓ Ticked off" : "Tick off"}
                          </button>
                          <button type="button" class="btn-text danger" data-action="delete-payment" data-id="${payment.id}">Delete</button>
                        </div>
                      </td>
                    </tr>`)
                    .join("")}
                </tbody>
              </table>
              <div class="table-foot">
                <span></span>
                <span class="foot-total">Not yet ticked ${formatGHS(summary.unreconciledPesewas)}</span>
              </div>
            </div>`
      }
      <p class="section-note" style="margin-top:18px;max-width:720px">
        Receipt payments appear here by themselves. Add statement credits
        above, then link them once you know whose they are.
      </p>
    </section>
  </div>`;
}

// ---------- Month end view ----------


function monthEndView() {
  const { stats, byMethod, byCategory, outstanding } = monthEndSummary(state, selectedMonth);
  const recon = reconciliationSummary(state, selectedMonth);
  return `
  <div class="page">
    ${pageHead(
      `Ruling off ${esc(monthLabel(selectedMonth))}`,
      `What was sold, what arrived, what went out.`,
      `<button type="button" class="btn" data-action="print-month-end">Print report</button>`,
    )}

    <div class="spread">
      <section aria-label="Month summary">
        <h2>${esc(monthLabel(selectedMonth))}, <span class="note">ruled off</span></h2>
        <div class="acct">
          <div class="row head-row"><span></span><span class="dots" style="border:none"></span><span class="amt">GH₵</span></div>
          ${acctRow(`Sales invoiced (${stats.receiptCount} receipts)`, stats.salesPesewas)}
          ${acctRow("Money collected", stats.collectedPesewas, "carbon")}
          <div class="row redink"><span>Expenses paid (${stats.expenseCount} recorded)</span><span class="dots"></span><span class="amt">(${amt(stats.expensesPesewas)})</span></div>
          <div class="row total"><span class="lbl">Net cash in hand</span><span class="dots"></span><span class="amt">${amt(stats.netPesewas)}</span></div>
        </div>
        <p class="export-links">Export CSV:
          <button type="button" class="btn-text" data-action="export-summary">Summary</button> ·
          <button type="button" class="btn-text" data-action="export-receipts">Receipts</button> ·
          <button type="button" class="btn-text" data-action="export-expenses">Expenses</button>
        </p>

        <h2 style="margin-top:36px">Before you close the book</h2>
        <div class="acct checklist">
          <div class="row"><span><span class="tick ${recon.awaitingCount === 0 ? "done" : "todo"}">${recon.awaitingCount === 0 ? "✓" : "○"}</span> Tick off electronic payments</span><span class="dots"></span><span class="amt">${recon.awaitingCount === 0 ? "done" : `${recon.awaitingCount} left`}</span></div>
          <div class="row"><span><span class="tick ${outstanding.length === 0 ? "done" : "todo"}">${outstanding.length === 0 ? "✓" : "○"}</span> Follow up outstanding balances</span><span class="dots"></span><span class="amt">${outstanding.length === 0 ? "done" : amt(stats.outstandingPesewas)}</span></div>
        </div>
      </section>

      <div>
        <section aria-label="By payment method">
          <h2>Collected by method</h2>
          <div class="acct">
            ${byMethod
              .map((row) => {
                const diff = row.salesPesewas - row.collectedPesewas;
                const note = diff > 0 ? ` <span class="diff-note">${amt(diff)} short</span>` : diff < 0 ? ` <span class="diff-note">${amt(-diff)} over</span>` : "";
                return `<div class="row"><span>${esc(row.label)}</span><span class="dots"></span><span class="amt"><span class="carbon">${amt(row.collectedPesewas)}</span>${note}</span></div>`;
              })
              .join("")}
          </div>
        </section>

        <section aria-label="Expenses by category" style="margin-top:36px">
          <h2>Expenses by category</h2>
          ${
            byCategory.length === 0
              ? `<p class="section-note">No expenses recorded this month.</p>`
              : `<div class="acct">
                  ${byCategory.map((row) => acctRow(esc(row.category), row.totalPesewas, "redink")).join("")}
                </div>`
          }
        </section>
      </div>
    </div>

    <section class="section" aria-labelledby="outstanding-heading">
      <div class="section-head">
        <h2 id="outstanding-heading">Carried forward, <span class="note">still owed</span></h2>
      </div>
      ${
        outstanding.length === 0
          ? `<p class="owed-note" style="padding-top:14px">Nobody owes you.</p>`
          : `<div class="table-wrap">
              <table class="data">
                <thead><tr>
                  <th scope="col">Date</th>
                  <th scope="col">Customer</th>
                  <th scope="col" class="num">Balance owed</th>
                  <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr></thead>
                <tbody>
                  ${outstanding
                    .map(
                      ({ receipt, balancePesewas }) => `
                    <tr>
                      <td class="date">${shortDate(receipt.date)}</td>
                      <td><span class="cell-main">${esc(receipt.customer)}</span><br>
                        <span class="cell-sub">${esc(receipt.number)}${receipt.phone ? ` · ${esc(formatPhone(receipt.phone))}` : ""}</span></td>
                      <td class="amt bal num">${amt(balancePesewas)}</td>
                      <td><div class="row-actions">
                        <button type="button" class="btn-text" data-action="record-payment" data-id="${receipt.id}">Record payment</button>
                        <button type="button" class="btn-text" data-action="view-receipt" data-id="${receipt.id}">View copy</button>
                      </div></td>
                    </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </section>

    <section class="section" aria-label="Your data">
      <details class="quiet-details">
        <summary>Your data <span class="note">stored only in this browser</span></summary>
        <div class="spread" style="margin-top:14px">
          <div>
            <h3>Backup and restore</h3>
            <p class="section-note" style="max-width:440px">Download a backup before clearing browser data.</p>
            <div class="data-actions">
              <button type="button" class="btn ghost btn-small" data-action="export-json">Download backup</button>
              <label class="btn ghost btn-small" for="import-file" style="cursor:pointer">Restore backup</label>
              <input type="file" id="import-file" accept="application/json,.json" class="visually-hidden">
            </div>
          </div>
          <div>
            <h3>Start over</h3>
            <div class="data-actions">
              <button type="button" class="btn ghost btn-small" data-action="reset-sample">Reset to sample data</button>
              <button type="button" class="btn ghost btn-small" data-action="start-fresh">Start with my business</button>
            </div>
          </div>
        </div>
      </details>
    </section>
  </div>`;
}

// ---------- Dialogs ----------

function openDialog(html, { wide = false } = {}) {
  const root = document.getElementById("dialog-root");
  root.innerHTML = `<dialog class="${wide ? "wide" : ""}" aria-modal="true">
    <div class="dialog-body">${html}</div>
  </dialog>`;
  const dialog = root.querySelector("dialog");
  dialog.addEventListener("close", () => {
    root.innerHTML = "";
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.showModal();
  const first = dialog.querySelector("[data-autofocus]") || dialog.querySelector("input, select, textarea, button");
  if (first) first.focus();
  return dialog;
}

function dialogHead(title, sub) {
  return `
    <div class="dialog-head">
      <div>
        <h2>${esc(title)}</h2>
        ${sub ? `<p class="dialog-sub">${esc(sub)}</p>` : ""}
      </div>
      <button type="button" class="icon-btn" data-close aria-label="Close">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
}

function errorSummary(errors) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return "";
  return `
    <div class="error-summary" tabindex="-1" id="error-summary" role="alert">
      <h3>There is a problem</h3>
      <ul>
        ${entries.map(([field, message]) => `<li><a href="#field-${esc(field)}">${esc(message)}</a></li>`).join("")}
      </ul>
    </div>`;
}

function fieldError(errors, name) {
  return errors[name] ? `<p class="error" id="error-${esc(name)}">${esc(errors[name])}</p>` : "";
}

function methodOptions(selected, electronicOnly = false) {
  return METHODS.filter((m) => !electronicOnly || m.electronic)
    .map((m) => `<option value="${m.id}" ${selected === m.id ? "selected" : ""}>${m.label}</option>`)
    .join("");
}

// ----- Receipt form -----

function itemRowHtml(item = { description: "", qty: 1, unitPesewas: 0 }, index = 0) {
  return `
    <div class="item-row" data-item-row>
      <div class="field item-desc">
        <label class="visually-hidden" for="item-desc-${index}">Item description</label>
        <input id="item-desc-${index}" data-item="description" type="text"
               placeholder="Item or service" value="${esc(item.description)}" autocomplete="off">
      </div>
      <div class="field item-qty">
        <label class="visually-hidden" for="item-qty-${index}">Quantity</label>
        <input id="item-qty-${index}" data-item="qty" type="number" min="0" step="any"
               inputmode="decimal" value="${esc(item.qty)}" aria-label="Quantity">
      </div>
      <div class="field item-price">
        <label class="visually-hidden" for="item-price-${index}">Unit price in cedis</label>
        <input id="item-price-${index}" data-item="price" type="text" inputmode="decimal"
               placeholder="0.00" value="${item.unitPesewas ? pesewasToInput(item.unitPesewas) : ""}"
               aria-label="Unit price in cedis">
      </div>
      <button type="button" class="icon-btn item-remove" data-remove-item aria-label="Remove item">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
}

function openReceiptForm(existing = null) {
  const isEdit = Boolean(existing);
  const receipt = existing || {
    customer: "",
    phone: "",
    date: todayString(),
    method: "mtn",
    items: [{ description: "", qty: 1, unitPesewas: 0 }],
    discountPesewas: 0,
    taxRatePercent: state.business.taxRatePercent || 0,
  };
  const paidSoFar = isEdit ? receiptPaidPesewas(existing, state.payments) : 0;

  const dialog = openDialog(
    `
    ${dialogHead(
      isEdit ? `Edit ${existing.number}` : "New receipt",
      isEdit
        ? "Recorded payments stay as they are."
        : `Number ${nextReceiptNumber(state.receipts, todayString())} is assigned when you save.`,
    )}
    <form id="receipt-form" novalidate>
      <div id="form-errors"></div>
      <div class="form-grid">
        <div class="field">
          <label for="field-customer">Customer name</label>
          <input id="field-customer" name="customer" type="text" value="${esc(receipt.customer)}"
                 autocomplete="name" data-autofocus>
          <span data-error-for="customer"></span>
        </div>
        <div class="field">
          <label for="field-phone">Phone (optional)</label>
          <input id="field-phone" name="phone" type="tel" value="${esc(receipt.phone)}"
                 placeholder="024 123 4567" autocomplete="tel" inputmode="tel">
          <span data-error-for="phone"></span>
        </div>
        <div class="field">
          <label for="field-date">Date</label>
          <input id="field-date" name="date" type="date" value="${esc(receipt.date)}">
          <span data-error-for="date"></span>
        </div>
        <div class="field">
          <label for="field-method">Payment method</label>
          <select id="field-method" name="method">${methodOptions(receipt.method)}</select>
        </div>
      </div>

      <div class="field">
        <label id="items-label">Items</label>
        <div class="items-head" aria-hidden="true">
          <span>Description</span><span>Qty</span><span>Unit price (GH₵)</span><span></span>
        </div>
        <div id="items-list" role="group" aria-labelledby="items-label">
          ${receipt.items.map((item, i) => itemRowHtml(item, i)).join("")}
        </div>
        <span data-error-for="items"></span>
        <button type="button" class="btn-text" id="add-item">Add another item</button>
      </div>

      <details class="quiet-details form-details" ${receipt.discountPesewas || receipt.taxRatePercent ? "open" : ""}>
        <summary>Discount or tax</summary>
      <div class="form-grid">
        <div class="field">
          <label for="field-discount">Discount (GH₵, optional)</label>
          <input id="field-discount" name="discount" type="text" inputmode="decimal"
                 placeholder="0.00" value="${receipt.discountPesewas ? pesewasToInput(receipt.discountPesewas) : ""}">
          <span data-error-for="discount"></span>
        </div>
        <div class="field">
          <label for="field-tax">Tax rate % (optional)</label>
          <p class="hint">Leave at 0 if you do not charge tax.</p>
          <input id="field-tax" name="taxRate" type="number" min="0" step="any" inputmode="decimal"
                 value="${esc(receipt.taxRatePercent || 0)}">
        </div>
      </div>
      </details>

      ${
        isEdit
          ? `<p class="card-note" style="color: var(--ink-faint);font-style:italic">Recorded payments so far: <strong>${formatGHS(paidSoFar)}</strong>.</p>`
          : `<div class="form-grid">
               <div class="field">
                 <label for="field-payment-state">Has the customer paid?</label>
                 <select id="field-payment-state" name="paymentState">
                   <option value="paid" selected>Paid in full</option>
                   <option value="partial">Part paid</option>
                   <option value="unpaid">Not paid yet</option>
                 </select>
               </div>
               <div class="field" id="amount-paid-field" hidden>
                 <label for="field-amountPaid">Amount paid now (GH₵)</label>
                 <input id="field-amountPaid" name="amountPaid" type="text" inputmode="decimal" placeholder="0.00">
                 <span data-error-for="amountPaid"></span>
               </div>
               <div class="field span-2" id="reference-field">
                 <label for="field-reference">MoMo or bank reference (optional)</label>
                 <input id="field-reference" name="reference" type="text" autocomplete="off"
                        placeholder="For example MP-0112-1608-D9">
               </div>
             </div>`
      }

      <div class="totals-box" aria-live="polite">
        <div class="acct">
          <div class="row" id="totals-subtotal-row"><span>Subtotal</span><span class="dots"></span><span class="amt" id="totals-subtotal">${formatGHS(0)}</span></div>
          <div class="row redink" id="totals-discount-row"><span>Discount</span><span class="dots"></span><span class="amt" id="totals-discount">${formatGHS(0)}</span></div>
          <div class="row" id="totals-tax-row"><span>Tax</span><span class="dots"></span><span class="amt" id="totals-tax">${formatGHS(0)}</span></div>
          <div class="row total"><span class="lbl">Total</span><span class="dots"></span><span class="amt" id="totals-total">${formatGHS(0)}</span></div>
        </div>
      </div>

      <div class="dialog-actions">
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn">${isEdit ? "Save changes" : "Save receipt"}</button>
      </div>
    </form>`,
    { wide: true },
  );

  const form = dialog.querySelector("#receipt-form");
  const itemsList = dialog.querySelector("#items-list");

  function readDraft() {
    const items = [...itemsList.querySelectorAll("[data-item-row]")].map((row) => ({
      description: row.querySelector('[data-item="description"]').value,
      qty: Number(row.querySelector('[data-item="qty"]').value) || 0,
      unitPesewas: parseMoneyToPesewas(row.querySelector('[data-item="price"]').value) || 0,
    }));
    const paymentState = form.paymentState ? form.paymentState.value : null;
    const totals = receiptTotals({
      items,
      discountPesewas: parseMoneyToPesewas(form.discount.value) || 0,
      taxRatePercent: Number(form.taxRate.value) || 0,
    });
    let amountPaidPesewas = null;
    if (!isEdit) {
      if (paymentState === "paid") amountPaidPesewas = totals.totalPesewas;
      else if (paymentState === "partial") {
        amountPaidPesewas = parseMoneyToPesewas(form.amountPaid.value);
      } else amountPaidPesewas = 0;
    }
    return {
      customer: form.customer.value.trim(),
      phone: form.phone.value.trim(),
      date: form.date.value,
      method: form.method.value,
      items: items.filter((i) => i.description.trim() || i.unitPesewas),
      discountPesewas: parseMoneyToPesewas(form.discount.value) || 0,
      taxRatePercent: Number(form.taxRate.value) || 0,
      amountPaidPesewas,
      reference: form.reference ? form.reference.value.trim() : "",
    };
  }

  function refreshTotals() {
    const draft = readDraft();
    const totals = receiptTotals(draft);
    dialog.querySelector("#totals-subtotal").textContent = formatGHS(totals.subtotalPesewas);
    dialog.querySelector("#totals-discount").textContent =
      totals.discountPesewas > 0 ? `-${formatGHS(totals.discountPesewas)}` : formatGHS(0);
    dialog.querySelector("#totals-tax").textContent = formatGHS(totals.taxPesewas);
    dialog.querySelector("#totals-total").textContent = formatGHS(totals.totalPesewas);
    const hasAdjustments = totals.discountPesewas > 0 || totals.taxPesewas > 0;
    dialog.querySelector("#totals-subtotal-row").hidden = !hasAdjustments;
    dialog.querySelector("#totals-discount-row").hidden = totals.discountPesewas === 0;
    dialog.querySelector("#totals-tax-row").hidden = totals.taxPesewas === 0;
  }

  function refreshPaymentFields() {
    if (isEdit) return;
    const paymentState = form.paymentState.value;
    dialog.querySelector("#amount-paid-field").hidden = paymentState !== "partial";
    dialog.querySelector("#reference-field").hidden =
      paymentState === "unpaid" || !isElectronicMethod(form.method.value);
  }

  form.addEventListener("input", () => {
    refreshTotals();
    refreshPaymentFields();
  });
  form.addEventListener("change", refreshPaymentFields);

  dialog.querySelector("#add-item").addEventListener("click", () => {
    const index = itemsList.querySelectorAll("[data-item-row]").length;
    itemsList.insertAdjacentHTML("beforeend", itemRowHtml(undefined, index));
    itemsList.querySelector(`#item-desc-${index}`).focus();
  });
  itemsList.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-item]");
    if (!remove) return;
    const rows = itemsList.querySelectorAll("[data-item-row]");
    if (rows.length === 1) {
      rows[0].querySelectorAll("input").forEach((input) => {
        input.value = input.dataset.item === "qty" ? "1" : "";
      });
    } else {
      remove.closest("[data-item-row]").remove();
    }
    refreshTotals();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const draft = readDraft();
    if (!isEdit && form.paymentState.value === "partial" && draft.amountPaidPesewas === null) {
      draft.amountPaidPesewas = -1;
    }
    const errors = validateReceiptDraft(draft);
    dialog.querySelector("#form-errors").innerHTML = errorSummary(errors);
    dialog.querySelectorAll("[data-error-for]").forEach((slot) => {
      slot.innerHTML = fieldError(errors, slot.dataset.errorFor);
    });
    ["customer", "phone", "date", "discount", "amountPaid"].forEach((name) => {
      const input = dialog.querySelector(`#field-${name}`);
      if (input) input.setAttribute("aria-invalid", errors[name] ? "true" : "false");
    });
    if (Object.keys(errors).length > 0) {
      const summary = dialog.querySelector("#error-summary");
      if (summary) summary.focus();
      return;
    }

    if (isEdit) {
      Object.assign(existing, {
        customer: draft.customer,
        phone: draft.phone,
        date: draft.date,
        method: draft.method,
        items: draft.items,
        discountPesewas: draft.discountPesewas,
        taxRatePercent: draft.taxRatePercent,
      });
      dialog.close();
      commit(`${existing.number} updated.`);
      return;
    }

    const receipt = {
      id: makeId("receipt"),
      number: nextReceiptNumber(state.receipts, draft.date),
      customer: draft.customer,
      phone: draft.phone,
      date: draft.date,
      method: draft.method,
      items: draft.items,
      discountPesewas: draft.discountPesewas,
      taxRatePercent: draft.taxRatePercent,
    };
    state.receipts.push(receipt);
    if (draft.amountPaidPesewas > 0) {
      state.payments.push({
        id: makeId("payment"),
        receiptId: receipt.id,
        date: draft.date,
        method: draft.method,
        amountPesewas: draft.amountPaidPesewas,
        reference: draft.reference,
        reconciled: !isElectronicMethod(draft.method),
      });
    }
    selectedMonth = draft.date.slice(0, 7);
    dialog.close();
    commit(
      draft.amountPaidPesewas > 0 && isElectronicMethod(draft.method)
        ? `${receipt.number} saved. Payment is ready to reconcile.`
        : `${receipt.number} saved.`,
    );
  });

  refreshTotals();
  refreshPaymentFields();
}

// ----- Receipt view and print -----


function receiptPaperHtml(receipt) {
  const totals = receiptTotals(receipt);
  const paid = receiptPaidPesewas(receipt, state.payments);
  const balance = totals.totalPesewas - paid;
  const status = receiptStatus(receipt, state.payments);
  const payments = state.payments
    .filter((pay) => pay.receiptId === receipt.id)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  return `
    <div class="receipt-object">
      <div class="receipt-copy">
        <p class="receipt-kicker">Customer copy</p>
        <p class="receipt-business">${esc(state.business.name)}${state.sample ? " (sample)" : ""}</p>
        <p class="receipt-meta">${[state.business.location, state.business.phone].filter(Boolean).map(esc).join(" · ")}</p>
        <div class="receipt-rule"></div>
        <div class="receipt-parties">
          <div>
            <p class="receipt-kicker">Received from</p>
            <p class="who">${esc(receipt.customer)}</p>
            ${receipt.phone ? `<p class="detail">${esc(formatPhone(receipt.phone))}</p>` : ""}
          </div>
          <div>
            <p class="receipt-kicker">Receipt</p>
            <p class="who mono" style="font-size:17px">${esc(receipt.number)}</p>
            <p class="detail">${formatDate(receipt.date)} · ${esc(methodLabel(receipt.method))}</p>
          </div>
        </div>
        <div class="receipt-lines">
          ${receipt.items
            .map(
              (item) => `
            <div class="row">
              <span class="desc">${esc(item.description)}<span class="each">${formatGHS(item.unitPesewas)} each</span></span>
              <span class="qty">${esc(item.qty)}×</span>
              <span class="dots"></span>
              <span class="line-amt">${amt(Math.round(item.qty * item.unitPesewas))}</span>
            </div>`,
            )
            .join("")}
        </div>
        <div class="receipt-totals">
          <div class="acct">
            ${totals.discountPesewas > 0 || totals.taxPesewas > 0 ? acctRow("Subtotal", totals.subtotalPesewas) : ""}
            ${totals.discountPesewas > 0 ? `<div class="row redink"><span>Discount</span><span class="dots"></span><span class="amt">−${amt(totals.discountPesewas)}</span></div>` : ""}
            ${totals.taxPesewas > 0 ? acctRow(`Tax (${esc(totals.taxRatePercent)}%)`, totals.taxPesewas) : ""}
            <div class="row total"><span class="lbl">Total</span><span class="dots"></span><span class="amt">${formatGHS(totals.totalPesewas)}</span></div>
          </div>
        </div>
        ${
          payments.length > 0
            ? `<div class="receipt-payments">
                ${payments
                  .map(
                    (pay) => `<div class="row"><span>Paid, ${esc(methodLabel(pay.method).toLowerCase())} · ${shortDate(pay.date)}${pay.reference ? `<br>ref ${esc(pay.reference)}` : ""}</span><span>${amt(pay.amountPesewas)}</span></div>`,
                  )
                  .join("")}
              </div>`
            : `<p class="receipt-balance owed">Nothing paid yet. <b>${formatGHS(totals.totalPesewas)}</b> due.</p>`
        }
        ${
          payments.length > 0
            ? balance > 0
              ? `<p class="receipt-balance owed">Balance due <b>${formatGHS(balance)}</b>.</p>`
              : balance < 0
                ? `<p class="receipt-balance owed">${formatGHS(Math.abs(balance))} overpaid, kept as credit.</p>`
                : ""
            : ""
        }
        <span class="stamp big ${status}">${statusLabel(status)}</span>
        <p class="receipt-thanks">Thank you.</p>
      </div>

      <aside class="receipt-stub" aria-label="Shop stub">
        <p class="stub-title">Shop stub</p>
        <div class="stub-rows">
          <div class="row"><span class="lbl">Receipt</span><span class="val">${esc(receipt.number)}</span></div>
          <div class="row"><span class="lbl">Date</span><span class="val">${formatDate(receipt.date)}</span></div>
          <div class="row"><span class="lbl">Customer</span><span class="val">${esc(receipt.customer)}</span></div>
          <div class="row"><span class="lbl">Total</span><span class="val">${formatGHS(totals.totalPesewas)}</span></div>
          <div class="row"><span class="lbl">Collected</span><span class="val carbon">${formatGHS(paid)}</span></div>
          ${balance !== 0 ? `<div class="row"><span class="lbl">${balance > 0 ? "Balance" : "Overpaid"}</span><span class="val red">${formatGHS(Math.abs(balance))}</span></div>` : ""}
          ${
            payments.length > 0
              ? payments
                  .map(
                    (pay) => `<div class="row"><span class="lbl">${pay.reconciled ? "✓ ticked off" : "awaiting tick"}</span><span class="val carbon">${esc(pay.reference || methodLabel(pay.method))}</span></div>`,
                  )
                  .join("")
              : `<div class="row"><span class="lbl">Payments</span><span class="val red">none yet</span></div>`
          }
        </div>
        <div class="barcode" aria-hidden="true">
          <div class="bars"></div>
        </div>
      </aside>
    </div>`;
}

function openReceiptView(receipt) {
  const balance = receiptBalancePesewas(receipt, state.payments);
  const dialog = openDialog(
    `
    ${dialogHead(receipt.number, "")}
    ${receiptPaperHtml(receipt)}
    <div class="dialog-actions">
      <span class="left dialog-quiet-actions">
        <button type="button" class="btn-text" data-action="edit-receipt" data-id="${receipt.id}">Edit</button>
        <button type="button" class="btn-text danger" data-action="delete-receipt" data-id="${receipt.id}">Delete</button>
      </span>
      ${
        balance > 0
          ? `<button type="button" class="btn ghost" data-action="record-payment" data-id="${receipt.id}">Record payment</button>`
          : ""
      }
      <button type="button" class="btn ghost" data-action="print-receipt" data-id="${receipt.id}">Print receipt</button>
      <button type="button" class="btn" data-close>Done</button>
    </div>`,
    { wide: true },
  );
  return dialog;
}

function printHtml(html) {
  const sheet = document.getElementById("print-sheet");
  sheet.innerHTML = html;
  window.print();
}


function monthEndPrintHtml() {
  const { stats, byMethod, byCategory, outstanding } = monthEndSummary(state, selectedMonth);
  return `
    <h1>${esc(state.business.name)}: ${esc(monthLabel(selectedMonth))}, ruled off</h1>
    <p class="print-meta">Month-end report${state.sample ? " (sample data)" : ""} · Generated ${formatDate(todayString())}</p>
    <div class="acct">
      ${acctRow(`Sales invoiced (${stats.receiptCount} receipts)`, stats.salesPesewas)}
      ${acctRow("Money collected", stats.collectedPesewas, "carbon")}
      <div class="row redink"><span>Expenses paid (${stats.expenseCount} recorded)</span><span class="dots"></span><span class="amt">(${amt(stats.expensesPesewas)})</span></div>
      ${acctRow("Still owed by customers", stats.outstandingPesewas, "redink")}
      <div class="row total"><span class="lbl">Net cash in hand</span><span class="dots"></span><span class="amt">${amt(stats.netPesewas)}</span></div>
    </div>
    <h2>Collected by method</h2>
    <div class="acct">
      ${byMethod.map((row) => {
        const diff = row.salesPesewas - row.collectedPesewas;
        const note = diff > 0 ? ` (${amt(diff)} short)` : diff < 0 ? ` (${amt(-diff)} over)` : "";
        return `<div class="row"><span>${esc(row.label)}</span><span class="dots"></span><span class="amt">${amt(row.collectedPesewas)}${note}</span></div>`;
      }).join("")}
    </div>
    <h2>Expenses by category</h2>
    <div class="acct">
      ${byCategory.length ? byCategory.map((row) => acctRow(esc(row.category), row.totalPesewas, "redink")).join("") : `<p>No expenses recorded.</p>`}
    </div>
    <h2>Carried forward, still owed</h2>
    ${
      outstanding.length
        ? `<div class="acct">${outstanding.map(({ receipt, balancePesewas }) => `<div class="row redink"><span>${esc(receipt.customer)} · ${esc(receipt.number)}</span><span class="dots"></span><span class="amt">${amt(balancePesewas)}</span></div>`).join("")}</div>`
        : `<p>Nobody owes anything for this month.</p>`
    }`;
}

// ----- Expense form -----

function openExpenseForm(existing = null) {
  const isEdit = Boolean(existing);
  const expense = existing || {
    date: todayString(),
    category: "Stock",
    vendor: "",
    amountPesewas: 0,
    method: "mtn",
    reference: "",
    note: "",
  };
  const dialog = openDialog(`
    ${dialogHead(isEdit ? "Edit expense" : "Record expense", "")}
    <form id="expense-form" novalidate>
      <div id="form-errors"></div>
      <div class="form-grid">
        <div class="field">
          <label for="field-amount">Amount (GH₵)</label>
          <input id="field-amount" name="amount" type="text" inputmode="decimal" placeholder="0.00"
                 value="${expense.amountPesewas ? pesewasToInput(expense.amountPesewas) : ""}" data-autofocus>
          <span data-error-for="amount"></span>
        </div>
        <div class="field">
          <label for="field-date">Date</label>
          <input id="field-date" name="date" type="date" value="${esc(expense.date)}">
          <span data-error-for="date"></span>
        </div>
        <div class="field">
          <label for="field-category">Category</label>
          <select id="field-category" name="category">
            ${EXPENSE_CATEGORIES.map((c) => `<option value="${esc(c)}" ${expense.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
          </select>
          <span data-error-for="category"></span>
        </div>
        <div class="field">
          <label for="field-method">Paid by</label>
          <select id="field-method" name="method">${methodOptions(expense.method)}</select>
        </div>
      </div>
      <details class="quiet-details form-details" ${expense.vendor || expense.reference || expense.note ? "open" : ""}>
        <summary>More detail</summary>
      <div class="form-grid">
        <div class="field">
          <label for="field-vendor">Paid to (optional)</label>
          <input id="field-vendor" name="vendor" type="text" value="${esc(expense.vendor)}" autocomplete="off">
        </div>
        <div class="field">
          <label for="field-reference">Reference (optional)</label>
          <input id="field-reference" name="reference" type="text" value="${esc(expense.reference)}" autocomplete="off">
        </div>
        <div class="field span-2">
          <label for="field-note">Note (optional)</label>
          <textarea id="field-note" name="note">${esc(expense.note)}</textarea>
        </div>
      </div>
      </details>
      <div class="dialog-actions">
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn">${isEdit ? "Save changes" : "Save expense"}</button>
      </div>
    </form>`);

  dialog.querySelector("#expense-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const draft = {
      date: form.date.value,
      category: form.category.value,
      vendor: form.vendor.value.trim(),
      amountPesewas: parseMoneyToPesewas(form.amount.value) || 0,
      method: form.method.value,
      reference: form.reference.value.trim(),
      note: form.note.value.trim(),
    };
    const errors = validateExpenseDraft(draft);
    dialog.querySelector("#form-errors").innerHTML = errorSummary(errors);
    dialog.querySelectorAll("[data-error-for]").forEach((slot) => {
      slot.innerHTML = fieldError(errors, slot.dataset.errorFor);
    });
    if (Object.keys(errors).length > 0) {
      const summary = dialog.querySelector("#error-summary");
      if (summary) summary.focus();
      return;
    }
    if (isEdit) Object.assign(existing, draft);
    else state.expenses.push({ id: makeId("expense"), ...draft });
    selectedMonth = draft.date.slice(0, 7);
    dialog.close();
    commit(isEdit ? "Expense updated." : "Expense recorded.");
  });
}

// ----- Payment form: statement line, record against receipt, or link -----

function openPaymentForm({ receipt = null, payment = null } = {}) {
  const isLink = Boolean(payment);
  const balance = receipt ? receiptBalancePesewas(receipt, state.payments) : 0;
  const openReceipts = state.receipts
    .filter((r) => receiptBalancePesewas(r, state.payments) > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const title = isLink
    ? "Link payment to a receipt"
    : receipt
      ? `Record payment for ${receipt.number}`
      : "Add statement payment";
  const sub = isLink
    ? `${formatGHS(payment.amountPesewas)} by ${methodLabel(payment.method)} on ${formatDate(payment.date)}.`
    : receipt
      ? `${receipt.customer} owes ${formatGHS(balance)} on this receipt.`
      : "A credit from your MoMo or bank statement that has no receipt yet.";

  const dialog = openDialog(`
    ${dialogHead(title, sub)}
    <form id="payment-form" novalidate>
      <div id="form-errors"></div>
      ${
        isLink
          ? `<div class="field">
               <label for="field-receiptId">Receipt</label>
               <select id="field-receiptId" name="receiptId" data-autofocus>
                 <option value="">Choose the receipt this payment belongs to</option>
                 ${state.receipts
                   .slice()
                   .sort((a, b) => (a.date < b.date ? 1 : -1))
                   .map(
                     (r) =>
                       `<option value="${r.id}">${esc(r.number)} · ${esc(r.customer)} · ${formatGHS(receiptTotals(r).totalPesewas)} · ${statusLabel(receiptStatus(r, state.payments))}</option>`,
                   )
                   .join("")}
               </select>
               <span data-error-for="receiptId"></span>
             </div>`
          : `<div class="form-grid">
               <div class="field">
                 <label for="field-amount">Amount (GH₵)</label>
                 <input id="field-amount" name="amount" type="text" inputmode="decimal" placeholder="0.00"
                        value="${receipt && balance > 0 ? pesewasToInput(balance) : ""}" data-autofocus>
                 <span data-error-for="amount"></span>
               </div>
               <div class="field">
                 <label for="field-date">Date</label>
                 <input id="field-date" name="date" type="date" value="${todayString()}">
                 <span data-error-for="date"></span>
               </div>
               <div class="field">
                 <label for="field-method">Method</label>
                 <select id="field-method" name="method">
                   ${receipt ? methodOptions(receipt.method) : methodOptions("mtn", true)}
                 </select>
                 <span data-error-for="method"></span>
               </div>
               <div class="field">
                 <label for="field-reference">Reference (optional)</label>
                 <input id="field-reference" name="reference" type="text" autocomplete="off"
                        placeholder="From the confirmation message">
               </div>
               ${
                 receipt
                   ? ""
                   : `<div class="field span-2">
                        <label for="field-receiptId">Link to an open receipt (optional)</label>
                        <p class="hint">Leave unlinked if you do not know whose money it is.</p>
                        <select id="field-receiptId" name="receiptId">
                          <option value="">Not linked yet</option>
                          ${openReceipts
                            .map(
                              (r) =>
                                `<option value="${r.id}">${esc(r.number)} · ${esc(r.customer)} · ${formatGHS(receiptBalancePesewas(r, state.payments))} owed</option>`,
                            )
                            .join("")}
                        </select>
                      </div>`
               }
             </div>`
      }
      <div class="dialog-actions">
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn">${isLink ? "Link payment" : "Save payment"}</button>
      </div>
    </form>`);

  dialog.querySelector("#payment-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    if (isLink) {
      const receiptId = form.receiptId.value;
      if (!receiptId) {
        const errors = { receiptId: "Choose a receipt to link this payment to." };
        dialog.querySelector("#form-errors").innerHTML = errorSummary(errors);
        dialog.querySelector('[data-error-for="receiptId"]').innerHTML = fieldError(errors, "receiptId");
        return;
      }
      payment.receiptId = receiptId;
      dialog.close();
      commit("Payment linked. Check it, then mark it reconciled.");
      return;
    }
    const draft = {
      date: form.date.value,
      method: form.method.value,
      amountPesewas: parseMoneyToPesewas(form.amount.value) || 0,
      reference: form.reference.value.trim(),
    };
    // Cash recorded against a receipt is fine; statement lines are electronic.
    const errors = receipt
      ? {
          ...(draft.amountPesewas > 0 ? {} : { amount: "Enter an amount more than zero." }),
          ...(draft.date ? {} : { date: "Enter a valid date." }),
        }
      : validatePaymentDraft(draft);
    dialog.querySelector("#form-errors").innerHTML = errorSummary(errors);
    dialog.querySelectorAll("[data-error-for]").forEach((slot) => {
      slot.innerHTML = fieldError(errors, slot.dataset.errorFor);
    });
    if (Object.keys(errors).length > 0) {
      const summary = dialog.querySelector("#error-summary");
      if (summary) summary.focus();
      return;
    }
    state.payments.push({
      id: makeId("payment"),
      receiptId: receipt ? receipt.id : form.receiptId.value || null,
      ...draft,
      reconciled: !isElectronicMethod(draft.method),
    });
    selectedMonth = draft.date.slice(0, 7);
    dialog.close();
    commit(
      isElectronicMethod(draft.method)
        ? "Payment saved. It is ready to reconcile."
        : "Payment recorded.",
    );
  });
}

// ----- Settings and confirm -----

function openSettings() {
  const dialog = openDialog(`
    ${dialogHead("Business settings", "Shown on receipts and the month-end report.")}
    <form id="settings-form" novalidate>
      <div id="form-errors"></div>
      <div class="field">
        <label for="field-name">Business name</label>
        <input id="field-name" name="name" type="text" value="${esc(state.business.name)}" data-autofocus>
        <span data-error-for="name"></span>
      </div>
      <div class="form-grid">
        <div class="field">
          <label for="field-phone">Phone (optional)</label>
          <input id="field-phone" name="phone" type="tel" value="${esc(state.business.phone)}" inputmode="tel">
        </div>
        <div class="field">
          <label for="field-location">Location (optional)</label>
          <input id="field-location" name="location" type="text" value="${esc(state.business.location)}">
        </div>
        <div class="field span-2">
          <label for="field-taxRatePercent">Default tax rate % (optional)</label>
          <p class="hint">Applied to new receipts. Your own rate; ReceiptOps does not set it.</p>
          <input id="field-taxRatePercent" name="taxRatePercent" type="number" min="0" step="any"
                 inputmode="decimal" value="${esc(state.business.taxRatePercent || 0)}">
        </div>
      </div>
      <div class="dialog-actions">
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn">Save settings</button>
      </div>
    </form>`);

  dialog.querySelector("#settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const name = form.name.value.trim();
    if (!name) {
      const errors = { name: "Enter your business name." };
      dialog.querySelector("#form-errors").innerHTML = errorSummary(errors);
      dialog.querySelector('[data-error-for="name"]').innerHTML = fieldError(errors, "name");
      return;
    }
    state.business = {
      name,
      phone: form.phone.value.trim(),
      location: form.location.value.trim(),
      taxRatePercent: Number(form.taxRatePercent.value) || 0,
    };
    if (state.sample && name !== "Adom Home Goods") state.sample = false;
    dialog.close();
    commit("Settings saved.");
  });
}

function openConfirm({ title, body, confirmLabel, onConfirm }) {
  const dialog = openDialog(`
    ${dialogHead(title, "")}
    <p>${esc(body)}</p>
    <div class="dialog-actions">
      <button type="button" class="btn ghost" data-close data-autofocus>Keep it</button>
      <button type="button" class="btn-danger" id="confirm-yes">${esc(confirmLabel)}</button>
    </div>`);
  dialog.querySelector("#confirm-yes").addEventListener("click", () => {
    dialog.close();
    onConfirm();
  });
}

// ---------- Render and events ----------

function render() {
  renderChrome();
  const route = currentRoute();
  const view = document.getElementById("view");
  view.innerHTML =
    route === "receipts"
      ? receiptsView()
      : route === "expenses"
        ? expensesView()
        : route === "reconciliation"
          ? reconciliationView()
          : route === "month-end"
            ? monthEndView()
            : dashboardView();

  const monthInput = document.getElementById("month-input");
  if (monthInput) {
    monthInput.addEventListener("change", () => {
      if (monthInput.value) {
        selectedMonth = monthInput.value;
        render();
      }
    });
  }
  bindFilters();
  bindImport();
}

function bindFilters() {
  const receiptSearch = document.getElementById("receipt-search");
  if (receiptSearch) {
    const update = () => {
      filters.receipts.query = receiptSearch.value;
      filters.receipts.status = document.getElementById("receipt-status").value;
      filters.receipts.method = document.getElementById("receipt-method").value;
      const receipts = filterReceipts(state.receipts, state.payments, {
        month: selectedMonth,
        ...filters.receipts,
      });
      document.getElementById("receipt-results").innerHTML = receiptsTable(receipts);
    };
    receiptSearch.addEventListener("input", update);
    document.getElementById("receipt-status").addEventListener("change", update);
    document.getElementById("receipt-method").addEventListener("change", update);
    document.getElementById("receipt-filters").addEventListener("submit", (e) => e.preventDefault());
  }
  const expenseSearch = document.getElementById("expense-search");
  if (expenseSearch) {
    const update = () => {
      filters.expenses.query = expenseSearch.value;
      filters.expenses.category = document.getElementById("expense-category").value;
      const expenses = filterExpenses(state.expenses, {
        month: selectedMonth,
        ...filters.expenses,
      });
      document.getElementById("expense-results").innerHTML = expensesTable(expenses);
    };
    expenseSearch.addEventListener("input", update);
    document.getElementById("expense-category").addEventListener("change", update);
    document.getElementById("expense-filters").addEventListener("submit", (e) => e.preventDefault());
  }
}

function bindImport() {
  const input = document.getElementById("import-file");
  if (!input) return;
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!isValidState(parsed)) throw new Error("shape");
      const before = snapshot();
      state = parsed;
      commit("Backup restored.", before);
    } catch {
      showToast("That file is not a ReceiptOps backup. Nothing was changed.");
    }
    input.value = "";
  });
}

document.addEventListener("click", (event) => {
  const closeBtn = event.target.closest("[data-close]");
  if (closeBtn) {
    const dialog = closeBtn.closest("dialog");
    if (dialog) dialog.close();
    return;
  }
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  const action = trigger.dataset.action;
  const id = trigger.dataset.id;
  const receipt = id ? state.receipts.find((r) => r.id === id) : null;
  const expense = id ? state.expenses.find((e) => e.id === id) : null;
  const payment = id ? state.payments.find((p) => p.id === id) : null;

  switch (action) {
    case "new-receipt":
      openReceiptForm();
      break;
    case "edit-receipt": {
      const open = document.querySelector("dialog");
      if (open) open.close();
      if (receipt) openReceiptForm(receipt);
      break;
    }
    case "view-receipt":
      if (receipt) openReceiptView(receipt);
      break;
    case "delete-receipt": {
      const open = document.querySelector("dialog");
      if (open) open.close();
      if (receipt) {
        openConfirm({
          title: `Delete ${receipt.number}?`,
          body: `The receipt for ${receipt.customer} (${formatGHS(receiptTotals(receipt).totalPesewas)}) and its recorded payments will be removed. You can undo straight after.`,
          confirmLabel: "Delete receipt",
          onConfirm: () => {
            const before = snapshot();
            state.receipts = state.receipts.filter((r) => r.id !== receipt.id);
            state.payments = state.payments.filter((p) => p.receiptId !== receipt.id);
            commit(`${receipt.number} deleted.`, before);
          },
        });
      }
      break;
    }
    case "record-payment": {
      const open = document.querySelector("dialog");
      if (open) open.close();
      if (receipt) openPaymentForm({ receipt });
      break;
    }
    case "print-receipt":
      if (receipt) printHtml(receiptPaperHtml(receipt));
      break;
    case "new-expense":
      openExpenseForm();
      break;
    case "edit-expense":
      if (expense) openExpenseForm(expense);
      break;
    case "delete-expense":
      if (expense) {
        openConfirm({
          title: "Delete this expense?",
          body: `${expense.category}, ${formatGHS(expense.amountPesewas)} on ${formatDate(expense.date)}, will be removed. You can undo straight after.`,
          confirmLabel: "Delete expense",
          onConfirm: () => {
            const before = snapshot();
            state.expenses = state.expenses.filter((e) => e.id !== expense.id);
            commit("Expense deleted.", before);
          },
        });
      }
      break;
    case "new-payment":
      openPaymentForm();
      break;
    case "link-payment":
      if (payment) openPaymentForm({ payment });
      break;
    case "toggle-reconciled":
      if (payment) {
        payment.reconciled = !payment.reconciled;
        commit(payment.reconciled ? "Payment reconciled." : "Payment marked as not reconciled.");
      }
      break;
    case "delete-payment":
      if (payment) {
        openConfirm({
          title: "Delete this payment?",
          body: `${formatGHS(payment.amountPesewas)} by ${methodLabel(payment.method)} on ${formatDate(payment.date)} will be removed. The receipt status will update. You can undo straight after.`,
          confirmLabel: "Delete payment",
          onConfirm: () => {
            const before = snapshot();
            state.payments = state.payments.filter((p) => p.id !== payment.id);
            commit("Payment deleted.", before);
          },
        });
      }
      break;
    case "settings":
      openSettings();
      break;
    case "export-summary":
      download(`receiptops-summary-${selectedMonth}.csv`, summaryCsv(state, selectedMonth));
      showToast("Summary CSV downloaded.");
      break;
    case "export-receipts":
      download(`receiptops-receipts-${selectedMonth}.csv`, receiptsCsv(state, selectedMonth));
      showToast("Receipts CSV downloaded.");
      break;
    case "export-expenses":
      download(`receiptops-expenses-${selectedMonth}.csv`, expensesCsv(state, selectedMonth));
      showToast("Expenses CSV downloaded.");
      break;
    case "export-json":
      download(
        `receiptops-backup-${todayString()}.json`,
        JSON.stringify(state, null, 2),
        "application/json",
      );
      showToast("Backup downloaded. Keep it somewhere safe.");
      break;
    case "print-month-end":
      printHtml(monthEndPrintHtml());
      break;
    case "reset-sample":
      openConfirm({
        title: "Reset to sample data?",
        body: "Every current record will be replaced with the fictional sample shop. Download a backup first if these records matter. You can undo straight after.",
        confirmLabel: "Reset to sample",
        onConfirm: () => {
          const before = snapshot();
          state = sampleState();
          selectedMonth = currentMonthKey();
          commit("Sample data restored.", before);
        },
      });
      break;
    case "start-fresh":
      openConfirm({
        title: "Start with your own business?",
        body: "The sample records will be cleared so you can record your real sales and expenses. You can undo straight after, or reset to sample data later from Month end.",
        confirmLabel: "Clear and start",
        onConfirm: () => {
          const before = snapshot();
          state = emptyState();
          selectedMonth = currentMonthKey();
          commit("Clean slate. Add your business name in settings, then issue a receipt.", before);
          openSettings();
        },
      });
      break;
    default:
      break;
  }
});

render();
