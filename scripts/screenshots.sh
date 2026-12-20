#!/usr/bin/env bash
# Regenerate README screenshots from the running app (sample data).
# Usage: npm start (in another terminal), then bash scripts/screenshots.sh
# Set CHROME to a Chromium/Chrome binary if it is not on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-chromium}"
BASE="${BASE:-http://127.0.0.1:4187}"
mkdir -p docs/screenshots
shot() {
  "$CHROME" --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --user-data-dir="$(mktemp -d)" --window-size="$2" \
    --virtual-time-budget=5000 \
    --screenshot="docs/screenshots/$1" "$BASE/$3"
}
shot dashboard.png 1440,1250 "#/dashboard"
shot owed.png 1440,1150 "#/owed"
shot receipts.png 1440,1150 "#/receipts"
shot expenses.png 1440,1100 "#/expenses"
shot reconciliation.png 1440,1250 "#/reconciliation"
shot month-end.png 1440,1450 "#/month-end"
shot mobile-dashboard.png 390,1100 "#/dashboard"
shot mobile-owed.png 390,1250 "#/owed"
shot mobile-reconciliation.png 390,1200 "#/reconciliation"
echo "Screenshots written to docs/screenshots/ (receipt-view.png is captured with the receipt dialog open)"
