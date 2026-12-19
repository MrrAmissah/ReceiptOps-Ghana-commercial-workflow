# ReceiptOps

Receipt and expense workflow for Ghanaian small businesses, kept like the
shop day book: a ruled ledger page on the desk. Record sales, issue
receipts, tick MoMo and bank payments off against the statement, and rule
off the month with clean records.

**Live demo:** https://mrramissah.github.io/ReceiptOps-Ghana-commercial-workflow/

Built for the shop that takes cash at the counter, MTN MoMo on the phone,
Telecel Cash from one customer and a bank transfer from another, then tries
to make it all agree at month end.

![ReceiptOps dashboard](docs/screenshots/dashboard.png)

## What it does

- **Receipts.** Issue numbered receipts with line items, discount and an
  optional tax rate you configure yourself. Record paid in full, part paid
  or not paid yet, with the MoMo or bank reference from the confirmation
  message. Print a tear-off customer copy; the shop stub stays in the book.
- **Status that cannot drift.** Paid, part paid, unpaid and overpaid are
  derived from recorded payments, never typed in by hand.
- **Expenses.** Rent, stock, transport, utilities, staff, marketing and
  fees, each with how it was paid and the reference to prove it.
- **Reconciliation.** Every MoMo and bank payment sits in one list, checked
  against its receipt. Part payments, overpayments and statement credits
  with no receipt are flagged with the exact difference. Add a line
  straight from your statement and link it when you know whose money it is.
- **Month end.** Sales invoiced, money collected, expenses, net cash, who
  still owes you, totals by payment method and expense category, a
  before-you-close checklist, CSV exports and a printable report.
- **Dashboard.** The month at a glance, sales by week, outstanding
  balances, and how much money is still waiting to be reconciled.

| Reconciliation | Receipt |
| --- | --- |
| ![Reconciliation view](docs/screenshots/reconciliation.png) | ![Receipt view](docs/screenshots/receipt-view.png) |

| Receipts | Month end |
| --- | --- |
| ![Receipts view](docs/screenshots/receipts.png) | ![Month-end view](docs/screenshots/month-end.png) |

![Mobile dashboard](docs/screenshots/mobile-dashboard.png)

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
full month working before you touch anything. Use **Start with my
business** when you are ready for your own records.

To deploy, publish the folder as static files: GitHub Pages, Netlify,
Render static site, or any web host. There is no server side.

## How reconciliation works

1. When you save a receipt paid by MoMo or bank transfer, the payment is
   recorded and appears in **Reconciliation** as awaiting a check.
2. Compare it with the confirmation message or statement line. The
   reference you saved on the receipt makes this a ten-second job.
3. Tick it off. Anything that does not match is flagged first:
   part paid shows how much is still owed, overpaid shows the extra, and a
   payment with no receipt shows as **No receipt** until you link it.
4. Money on your statement with no receipt yet can be added with **Add
   statement payment**, then linked to a receipt later.

The summary always shows expected (electronic receipts issued), recorded
(payments on record), the difference, and how much is ticked off, so the
gap is a number you can chase rather than a feeling.

## Your data

ReceiptOps is local first. Records live only in your browser's
`localStorage`. Nothing is uploaded, there are no accounts and no tracking.

That also means the backup is yours to keep:

- **Month end, Your data, Download backup** saves every record as JSON.
- **Restore backup** loads that file on the same or another device.
- Download a backup before clearing browser data or switching phones.
- CSV exports (summary, receipts, expenses) open in Excel, Google Sheets
  or LibreOffice for your accountant or your own analysis.

Money is stored as integer pesewas internally, so totals never drift from
floating point rounding. Amounts display as GH₵ with two decimals.

## Tests

Pure logic (money, totals, status, reconciliation, CSV, filtering) lives in
`js/core.js` and is covered by Node's built-in test runner:

```sh
npm test
```

17 tests, no dependencies. Node 18 or newer.

## Project structure

```text
index.html          App shell: desk, top bar, ledger sheet
css/styles.css      Day book identity: ruling, ink colours, stamps, print
assets/fonts/       Self-hosted Newsreader and IBM Plex Mono (OFL)
js/core.js          Pure logic: money, receipts, reconciliation, CSV
js/sample.js        Fictional sample business (labelled sample data)
js/app.js           Views, dialogs, storage, events
tests/core.test.js  Node test suite for the core logic
docs/screenshots/   Screenshots used in this README
```

The interface is the shop ledger itself. Sales are written in black ink,
money collected in carbon blue, and what is still owed in red until a
PAID stamp settles it. Figures are set in IBM Plex Mono and aligned to the
pesewa, totals carry dotted leaders and a double underline, and the
receipt view is a tear-off customer copy with the shop stub retained
beside the perforation. Newsreader and IBM Plex Mono are self-hosted
under the SIL Open Font License; see `assets/fonts/OFL-NOTICE.txt`. No
external calls are made.

## Honest limitations

- One business, one browser. There is no multi-user access, cloud sync or
  staff permissions. The JSON backup is the bridge between devices.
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
- WhatsApp-ready receipt text to send a customer after a sale.
- Optional encrypted backup file with a passphrase.
- Thermal-printer receipt layout for 80mm rolls.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
Please keep the ground rules: no dependencies, no build step, no external
calls, money in pesewas, and tests for logic changes.

## Licence

MIT. See [LICENSE](LICENSE).
