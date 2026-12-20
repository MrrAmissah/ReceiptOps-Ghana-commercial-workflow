# ReceiptOps

Receipt and expense workflow for Ghanaian small businesses, built around
one question: how much money is left this month, and who still owes you?
Record sales, issue receipts, chase balances from the owed inbox, tick
MoMo and bank payments off against the statement, and close the month
with clean records.

**Live demo:** https://mrramissah.github.io/ReceiptOps-Ghana-commercial-workflow/

Built for the shop that takes cash at the counter, MTN MoMo on the phone,
Telecel Cash from one customer and a bank transfer from another, then
tries to make it all agree at month end.

![ReceiptOps money home: money left this month, cashflow by week, who still owes, latest entries](docs/screenshots/dashboard.png)

## What it does

- **Money home.** Money left this month up front, with collected, spent
  and sold beside it, a cashflow chart by week (money in against money
  out), an owed strip naming the customers to chase, and the latest
  entries with channel and status pills.
- **Receipts.** Issue numbered receipts with line items, discount and an
  optional tax rate you configure yourself. Record paid in full, part
  paid or not paid yet, with the MoMo or bank reference from the
  confirmation message. Print a customer copy; the shop stub stays on
  screen beside it.
- **Status that cannot drift.** Paid, part paid, owed and overpaid are
  derived from recorded payments, never typed in by hand.
- **Owed inbox.** Everything that needs attention in one list: balances
  owed (with how long they have waited), unmatched statement payments
  and overpayments. Pick an item to record a payment, send a WhatsApp
  reminder to the customer's number, or link the payment to its receipt.
- **Expenses.** Rent, stock, transport, utilities, staff, marketing and
  fees, each with how it was paid and the reference to prove it.
- **Reconcile.** Every MoMo and bank payment in one list, checked
  against its receipt. Part payments, overpayments and statement credits
  with no receipt are flagged with the exact difference. Add a line
  straight from your statement and link it when you know whose money it
  is.
- **Month end.** Sales invoiced, money collected, expenses, money left,
  who still owes you, totals by payment method and expense category, a
  before-you-close checklist, CSV exports and a printable report.

| Owed inbox | Receipt |
| --- | --- |
| ![Owed inbox: needs attention list with a balance detail panel](docs/screenshots/owed.png) | ![Receipt view: customer copy and shop stub](docs/screenshots/receipt-view.png) |

| Reconcile | Month end |
| --- | --- |
| ![Reconcile view: electronic payments with check flags](docs/screenshots/reconciliation.png) | ![Month-end view: summary, checklist, method and category totals](docs/screenshots/month-end.png) |

| Receipts | Expenses |
| --- | --- |
| ![Receipts view with channel and status pills](docs/screenshots/receipts.png) | ![Expenses view](docs/screenshots/expenses.png) |

| Mobile money home | Mobile owed inbox |
| --- | --- |
| ![Mobile dashboard](docs/screenshots/mobile-dashboard.png) | ![Mobile owed inbox](docs/screenshots/mobile-owed.png) |

## Quick start

No build step, no dependencies, no account. You need any static file
server, or just open `index.html` in a browser.

```sh
git clone https://github.com/MrrAmissah/ReceiptOps-Ghana-commercial-workflow.git
cd ReceiptOps-Ghana-commercial-workflow
npm start          # serves on http://127.0.0.1:4187
```

Or with Python directly:

```sh
python3 -m http.server 4187
```

Then open <http://127.0.0.1:4187>. The app opens with a fictional sample
shop, Adom Home Goods, clearly labelled as sample data, so you can see a
full month working before you touch anything. Use **Start with my own
business** when you are ready for your own records.

To deploy, publish the folder as static files: GitHub Pages, Netlify,
Render static site, or any web host. There is no server side.

## How reconciliation works

1. When you save a receipt paid by MoMo or bank transfer, the payment is
   recorded and appears in **Reconcile** as waiting to be ticked off.
2. Compare it with the confirmation message or statement line. The
   reference you saved on the receipt makes this a ten-second job.
3. Tick it off. Anything that does not match is flagged first: part paid
   shows how much is still owed, overpaid shows the extra, and a payment
   with no receipt shows as **No receipt** until you link it.
4. Money on your statement with no receipt yet can be added with **Add
   statement payment**, then linked to a receipt later. It also shows
   up in the **Owed** inbox until it has a home.

The summary always shows expected (electronic receipts issued), recorded
(payments on record), the difference, and how much is ticked off, so the
gap is a number you can chase rather than a feeling.

## Your data

ReceiptOps is local first. Records live only in your browser's
`localStorage`. Nothing is uploaded, there are no accounts and no
tracking. The one outbound link is the WhatsApp reminder in the owed
inbox, which opens WhatsApp with a message you can edit before sending,
and only for your own records, never for sample data.

That also means the backup is yours to keep:

- **Month end, Your data, Download backup** saves every record as JSON.
- **Restore backup** loads that file on the same or another device.
- Download a backup before clearing browser data or switching phones.
- CSV exports (summary, receipts, expenses) open in Excel, Google Sheets
  or LibreOffice for your accountant or your own analysis.

Money is stored as integer pesewas internally, so totals never drift
from floating point rounding. Amounts display as GH₵ with two decimals.

## Tests

Pure logic (money, totals, status, reconciliation, CSV, filtering) lives
in `js/core.js` and is covered by Node's built-in test runner:

```sh
npm test
```

17 tests, no dependencies. Node 18 or newer.

## Project structure

```text
index.html          App shell: sidebar, navigation, badges
css/styles.css      Money-home design system, print styles
assets/fonts/       Self-hosted Instrument Sans and IBM Plex Mono (OFL)
js/core.js          Pure logic: money, receipts, reconciliation, CSV
js/sample.js        Fictional sample business (labelled sample data)
js/app.js           Views, dialogs, storage, events
tests/core.test.js  Node test suite for the core logic
scripts/            Screenshot regeneration for this README
docs/screenshots/   Screenshots used in this README
```

The interface is a money home, not a ledger costume. One sans family
(Instrument Sans) carries everything, with tabular numbers so amounts
line up, and IBM Plex Mono only for receipt numbers and payment
references. Money green means collected and settled, amber means owed,
and cream appears in exactly one place: the owed strip on the home
screen. Channel pills carry the real channel colours (MTN yellow,
Telecel red, bank blue, cash green) so a payment's route reads at a
glance. Fonts are self-hosted under the SIL Open Font License; see
`assets/fonts/OFL-NOTICE.txt`. No external calls are made.

## Honest limitations

- One business, one browser. There is no multi-user access, cloud sync
  or staff permissions. The JSON backup is the bridge between devices.
- ReceiptOps does not connect to MTN, Telecel, AT or your bank. Payments
  are recorded by you, from confirmations and statements. That is
  deliberate: no credentials, no fees, works offline.
- The tax rate is a setting you control. ReceiptOps does not claim a
  current Ghana tax rate and is not tax advice. Check your obligations
  with the Ghana Revenue Authority or your accountant.
- Clearing browser site data deletes records. Keep backups.

## Roadmap

- Import a MoMo statement CSV and auto-match references.
- Customer balances across months, with a follow-up list.
- Optional encrypted backup file with a passphrase.
- Thermal-printer receipt layout for 80mm rolls.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
Please keep the ground rules: no dependencies, no build step, no external
calls, money in pesewas, and tests for logic changes.

## Licence

MIT. See [LICENSE](LICENSE).
