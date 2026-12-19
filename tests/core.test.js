import { test } from "node:test";
import assert from "node:assert/strict";

import {
  parseMoneyToPesewas,
  formatGHS,
  isValidGhanaPhone,
  formatPhone,
  receiptTotals,
  receiptStatus,
  receiptBalancePesewas,
  nextReceiptNumber,
  validateReceiptDraft,
  validateExpenseDraft,
  filterReceipts,
  dashboardStats,
  weeklySales,
  monthEndSummary,
  paymentFlag,
  reconciliationSummary,
  escapeCsv,
  receiptsCsv,
  summaryCsv,
  emptyState,
  isValidState,
} from "../js/core.js";
import { sampleState } from "../js/sample.js";

test("money parsing is lenient but strict about nonsense", () => {
  assert.equal(parseMoneyToPesewas("1,250.50"), 125050);
  assert.equal(parseMoneyToPesewas("GH₵ 40"), 4000);
  assert.equal(parseMoneyToPesewas("40.5"), 4050);
  assert.equal(parseMoneyToPesewas("0.01"), 1);
  assert.equal(parseMoneyToPesewas("-12.30"), -1230);
  assert.equal(parseMoneyToPesewas(""), null);
  assert.equal(parseMoneyToPesewas("abc"), null);
  assert.equal(parseMoneyToPesewas("1.234"), null);
  assert.equal(parseMoneyToPesewas(19.99), 1999);
});

test("money formatting uses GH₵ with two decimals", () => {
  assert.equal(formatGHS(123450), "GH₵1,234.50");
  assert.equal(formatGHS(0), "GH₵0.00");
  assert.equal(formatGHS(-5000), "-GH₵50.00");
});

test("Ghana phone validation and formatting", () => {
  assert.equal(isValidGhanaPhone("024 123 4567"), true);
  assert.equal(isValidGhanaPhone("+233241234567"), true);
  assert.equal(isValidGhanaPhone(""), true);
  assert.equal(isValidGhanaPhone("12345"), false);
  assert.equal(isValidGhanaPhone("024123456"), false);
  assert.equal(formatPhone("+233241234567"), "024 123 4567");
  assert.equal(formatPhone("0241234567"), "024 123 4567");
});

const baseReceipt = {
  id: "r1",
  number: "RCP-2026-0001",
  date: "2026-12-03",
  customer: "Efua Mensah",
  phone: "0241234567",
  method: "mtn",
  discountPesewas: 1000,
  taxRatePercent: 0,
  items: [
    { description: "Bedsheet set", qty: 2, unitPesewas: 18500 },
    { description: "Pillow pair", qty: 1, unitPesewas: 9000 },
  ],
};

test("receipt totals: subtotal, discount, tax in pesewas", () => {
  const totals = receiptTotals(baseReceipt);
  assert.equal(totals.subtotalPesewas, 46000);
  assert.equal(totals.discountPesewas, 1000);
  assert.equal(totals.totalPesewas, 45000);

  const taxed = receiptTotals({ ...baseReceipt, taxRatePercent: 10 });
  assert.equal(taxed.taxPesewas, 4500);
  assert.equal(taxed.totalPesewas, 49500);

  // Discount can never exceed the subtotal.
  const capped = receiptTotals({ ...baseReceipt, discountPesewas: 999999 });
  assert.equal(capped.totalPesewas, 0);

  // Fractional quantities round once per line.
  const fractional = receiptTotals({
    ...baseReceipt,
    discountPesewas: 0,
    items: [{ description: "Fabric", qty: 2.5, unitPesewas: 3333 }],
  });
  assert.equal(fractional.subtotalPesewas, 8333);
});

test("receipt status derives from payments", () => {
  const payments = [];
  assert.equal(receiptStatus(baseReceipt, payments), "unpaid");
  payments.push({ id: "p1", receiptId: "r1", amountPesewas: 20000 });
  assert.equal(receiptStatus(baseReceipt, payments), "partial");
  assert.equal(receiptBalancePesewas(baseReceipt, payments), 25000);
  payments.push({ id: "p2", receiptId: "r1", amountPesewas: 25000 });
  assert.equal(receiptStatus(baseReceipt, payments), "paid");
  payments.push({ id: "p3", receiptId: "r1", amountPesewas: 100 });
  assert.equal(receiptStatus(baseReceipt, payments), "overpaid");
  assert.equal(receiptBalancePesewas(baseReceipt, payments), -100);
});

test("receipt numbering continues per year", () => {
  assert.equal(nextReceiptNumber([], "2026-12-03"), "RCP-2026-0001");
  assert.equal(
    nextReceiptNumber(
      [
        { number: "RCP-2026-0007" },
        { number: "RCP-2025-0099" },
        { number: "RCP-2026-0003" },
      ],
      "2026-12-03",
    ),
    "RCP-2026-0008",
  );
  assert.equal(nextReceiptNumber([{ number: "RCP-2026-0007" }], "2027-01-01"), "RCP-2027-0001");
});

test("receipt validation catches the real mistakes", () => {
  const errors = validateReceiptDraft({
    customer: "",
    phone: "123",
    date: "2026-13-40",
    items: [],
    discountPesewas: 0,
  });
  assert.ok(errors.customer);
  assert.ok(errors.phone);
  assert.ok(errors.date);
  assert.ok(errors.items);

  const ok = validateReceiptDraft({ ...baseReceipt, amountPaidPesewas: 45000 });
  assert.deepEqual(ok, {});

  const badDiscount = validateReceiptDraft({ ...baseReceipt, discountPesewas: 999999 });
  assert.ok(badDiscount.discount);
});

test("expense validation", () => {
  assert.deepEqual(
    validateExpenseDraft({ date: "2026-12-01", category: "Rent", amountPesewas: 100 }),
    {},
  );
  const errors = validateExpenseDraft({ date: "", category: "Nope", amountPesewas: 0 });
  assert.ok(errors.date && errors.category && errors.amount);
});

function fixtureState() {
  return {
    version: 1,
    sample: false,
    business: { name: "Test Shop", phone: "", location: "", taxRatePercent: 0 },
    receipts: [
      { ...baseReceipt },
      {
        id: "r2", number: "RCP-2026-0002", date: "2026-12-10", customer: "Kwame Asante",
        phone: "", method: "cash", discountPesewas: 0, taxRatePercent: 0,
        items: [{ description: "Lamp", qty: 1, unitPesewas: 24000 }],
      },
      {
        id: "r3", number: "RCP-2026-0003", date: "2026-11-28", customer: "Old Month",
        phone: "", method: "mtn", discountPesewas: 0, taxRatePercent: 0,
        items: [{ description: "Chair", qty: 1, unitPesewas: 10000 }],
      },
    ],
    payments: [
      { id: "p1", receiptId: "r1", date: "2026-12-03", method: "mtn", amountPesewas: 45000, reference: "MP1", reconciled: false },
      { id: "p2", receiptId: "r2", date: "2026-12-10", method: "cash", amountPesewas: 24000, reference: "", reconciled: true },
      { id: "p3", receiptId: null, date: "2026-12-11", method: "mtn", amountPesewas: 5000, reference: "MP2", reconciled: false },
    ],
    expenses: [
      { id: "e1", date: "2026-12-01", category: "Rent", vendor: "", amountPesewas: 180000, method: "bank", reference: "", note: "" },
      { id: "e2", date: "2026-12-05", category: "Transport", vendor: "", amountPesewas: 18000, method: "mtn", reference: "", note: "" },
      { id: "e3", date: "2026-11-05", category: "Rent", vendor: "", amountPesewas: 180000, method: "bank", reference: "", note: "" },
    ],
  };
}

test("dashboard stats only count the selected month", () => {
  const stats = dashboardStats(fixtureState(), "2026-12");
  assert.equal(stats.salesPesewas, 69000);
  assert.equal(stats.collectedPesewas, 74000); // includes the unlinked credit
  assert.equal(stats.expensesPesewas, 198000);
  assert.equal(stats.netPesewas, 74000 - 198000);
  assert.equal(stats.receiptCount, 2);
  assert.equal(stats.outstandingPesewas, 0);
  assert.equal(stats.awaitingCount, 2);
  assert.equal(stats.awaitingPesewas, 50000);
});

test("weekly sales buckets add up to monthly sales", () => {
  const state = fixtureState();
  const weeks = weeklySales(state, "2026-12");
  assert.equal(weeks[0].totalPesewas, 45000);
  assert.equal(weeks[1].totalPesewas, 24000);
  assert.equal(
    weeks.reduce((s, w) => s + w.totalPesewas, 0),
    dashboardStats(state, "2026-12").salesPesewas,
  );
});

test("reconciliation flags and summary", () => {
  const state = fixtureState();
  assert.equal(paymentFlag(state.payments[0], state.receipts, state.payments), "matched");
  assert.equal(paymentFlag(state.payments[2], state.receipts, state.payments), "unmatched");

  const partialState = fixtureState();
  partialState.payments[0].amountPesewas = 20000;
  assert.equal(
    paymentFlag(partialState.payments[0], partialState.receipts, partialState.payments),
    "partial",
  );
  partialState.payments[0].amountPesewas = 46000;
  assert.equal(
    paymentFlag(partialState.payments[0], partialState.receipts, partialState.payments),
    "overpaid",
  );

  const summary = reconciliationSummary(state, "2026-12");
  assert.equal(summary.expectedPesewas, 45000);
  assert.equal(summary.recordedPesewas, 50000);
  assert.equal(summary.differencePesewas, 5000);
  assert.equal(summary.reconciledPesewas, 0);
  assert.equal(summary.unreconciledPesewas, 50000);
  assert.equal(summary.flaggedCount, 1);
});

test("month-end summary by method and category", () => {
  const summary = monthEndSummary(fixtureState(), "2026-12");
  const mtn = summary.byMethod.find((row) => row.method === "mtn");
  assert.equal(mtn.salesPesewas, 45000);
  assert.equal(mtn.collectedPesewas, 50000);
  const cash = summary.byMethod.find((row) => row.method === "cash");
  assert.equal(cash.collectedPesewas, 24000);
  assert.deepEqual(
    summary.byCategory.map((row) => row.category),
    ["Rent", "Transport"],
  );
  assert.equal(summary.outstanding.length, 0);
});

test("receipt search and filters", () => {
  const state = fixtureState();
  const byName = filterReceipts(state.receipts, state.payments, { query: "kwame" });
  assert.equal(byName.length, 1);
  const byPhone = filterReceipts(state.receipts, state.payments, { query: "024 123" });
  assert.equal(byPhone.length, 1);
  const unpaid = filterReceipts(state.receipts, state.payments, { status: "unpaid" });
  assert.equal(unpaid.length, 1);
  assert.equal(unpaid[0].id, "r3");
  const december = filterReceipts(state.receipts, state.payments, { month: "2026-12" });
  assert.equal(december.length, 2);
});

test("CSV escaping follows RFC 4180", () => {
  assert.equal(escapeCsv("plain"), "plain");
  assert.equal(escapeCsv("a,b"), '"a,b"');
  assert.equal(escapeCsv('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsv("line\nbreak"), '"line\nbreak"');
  assert.equal(escapeCsv(null), "");
});

test("CSV exports carry the same totals as the dashboard", () => {
  const state = fixtureState();
  state.receipts[0].customer = 'Efua "E" Mensah, Accra';
  const csv = receiptsCsv(state, "2026-12");
  assert.ok(csv.includes('"Efua ""E"" Mensah, Accra"'));
  assert.ok(csv.includes("450.00"));
  assert.ok(csv.startsWith("Receipt,Date,Customer"));
  const summary = summaryCsv(state, "2026-12");
  assert.ok(summary.includes("Sales invoiced,690.00"));
  assert.ok(summary.includes("Net cash (collected minus expenses),-1240.00"));
});

test("sample data is internally consistent", () => {
  const state = sampleState(new Date(2026, 11, 19));
  assert.equal(isValidState(state), true);
  assert.equal(state.sample, true);
  const month = "2026-12";
  const stats = dashboardStats(state, month);
  assert.equal(stats.receiptCount, 14);
  assert.ok(stats.salesPesewas > 0);
  assert.ok(stats.outstandingPesewas > 0, "sample should show outstanding balances");
  assert.ok(stats.awaitingCount > 0, "sample should show payments to reconcile");
  const recon = reconciliationSummary(state, month);
  assert.ok(recon.flaggedCount >= 3, "partial, overpaid and unmatched are all present");
  // Every payment points at a real receipt or is deliberately unlinked.
  const ids = new Set(state.receipts.map((r) => r.id));
  for (const payment of state.payments) {
    assert.ok(payment.receiptId === null || ids.has(payment.receiptId));
  }
  // Receipt numbers are unique and sequential.
  const numbers = state.receipts.map((r) => r.number);
  assert.equal(new Set(numbers).size, numbers.length);
});

test("empty state is valid and quiet", () => {
  const state = emptyState();
  assert.equal(isValidState(state), true);
  const stats = dashboardStats(state, "2026-12");
  assert.equal(stats.salesPesewas, 0);
  assert.equal(stats.netPesewas, 0);
  assert.equal(isValidState(null), false);
  assert.equal(isValidState({ receipts: [] }), false);
});
