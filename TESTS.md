# Version 4 local verification

Run `npm test` with Node 24 and port 8787 free. No real provider or business records are needed.

- test.mjs covers V3 regression scenarios for FIFO, discounting, returns, ads, CSV and reversals.
- test-v4.mjs covers landed costs, partial receipts, cash and COD differences, duplicate allocations, repeat orders, Bangla digits, post-settlement returns, cost locks, profile merge, Trash and attribution.
- test-local.mjs starts a temporary SQLite installation and checks history recovery, restart, same-revision concurrent submissions, duplicate retry rejection, stock limits, local API restrictions and workspace separation.

The Vite production build and TypeScript check of lib/*.mjs passed. The JSX and server are JavaScript. No whole-project static type check is claimed.

Chromium smoke checks opened all 29 screens at 1366 and 390 CSS pixels and checked page overflow. Browser workflows exercised inline supplier creation, partial PO receipt, payment, delivery, COD deposit, mobile repeat draft, return after deposit, defaults, multi-SKU freight, reminder snooze and help search. The Node copy utility was checked with a V3 test database and overwrite refusal. Native Windows launching, merchant services, every form combination and the owner's actual data were not tested.
