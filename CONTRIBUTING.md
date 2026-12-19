# Contributing to ReceiptOps

Thanks for helping Ghanaian small businesses keep clean records.

## Ground rules

- **No dependencies, no build step.** Vanilla HTML, CSS and JavaScript
  modules only. The whole app must keep working from a static folder.
- **No external calls.** No analytics, no fonts from a CDN, no APIs.
  Records stay in the browser.
- **Money is integer pesewas.** Never store cedis as a float. Format with
  `formatGHS` at display time only.
- **Logic goes in `js/core.js`** as pure functions, with tests in
  `tests/core.test.js`. DOM and storage code stays in `js/app.js`.
- **Sample data stays fictional** and clearly labelled. No real people,
  businesses or phone numbers.
- **Accessibility is part of done.** Visible labels, focus states,
  status shown with text and not colour alone, usable at 390px wide.

## Running locally

```sh
npm start   # http://127.0.0.1:4187
npm test    # Node built-in test runner, no install needed
```

## Pull requests

1. Describe the change and why a shop owner would want it.
2. Add or update tests for any logic change.
3. Check the dashboard, receipts, reconciliation and month-end views at
   desktop and 390px widths. Screenshots in the pull request help a lot.
4. Keep copy plain and short. Verb plus object on buttons: "Save receipt",
   not "Submit".
