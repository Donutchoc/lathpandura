# Lathpandura DMS — Order Management Module

Part of the Lathpandura Agribiz Distributors Pvt Ltd Distribution Management
System (SLIIT Year 3 group project). This folder holds the **Order Manager**
module: its web screens, its API, and the SQL for the database.

**Open these two in a browser first** — they are the step-by-step guides with tick
boxes, copy buttons and progress saved in the browser:

| Guide | What it is for |
| ----- | -------------- |
| [SETUP.html](SETUP.html) | Install, create the Supabase database, run it. Every step is small, with a copy button on every command. |
| [TESTING.html](TESTING.html) | Click-by-click test of all 16 requirements. Mark each check Pass or Fail, then press **Copy results**. |
| [ORDER_MODULE_PLAN.html](ORDER_MODULE_PLAN.html) | The plan, with the decisions and the open questions for the team. |

Plain-text versions of the same three documents (for the report appendix or a diff):
[SETUP.md](SETUP.md) · [TESTING.md](TESTING.md) · [ORDER_MODULE_PLAN.md](ORDER_MODULE_PLAN.md)

## Quick start (no database needed)

```bash
npm install
cd server && npm install

# terminal 1 — API on a PostgreSQL that runs inside Node
npm run dev:memory

# terminal 2 — the web app
cd .. && npm run dev
```

Open <http://localhost:5173> and sign in as `order` / `Order@2026`.

## What the module does

Register and maintain customers · search the product catalogue · build an order
with server-calculated prices, discounts, free issues and VAT · check stock and
confirm (which reserves stock) · follow the warehouse · generate and print
invoices · schedule and follow deliveries · approve or reject invoice adjustment
requests · see a dashboard, reports (CSV/PDF) and an audit log.

It deliberately **cannot** change products, prices, stock, warehouse statuses,
delivery statuses, invoice verification or payment — those belong to other
modules. It only reads them, through `server/src/orders/integrations/`.

## Layout

```
src/                     React client
  pages/Login.jsx        shared login page (all six roles)
  shared/                api client, auth, UI kit, layout, hooks, utils
  modules/orders/        the Order Manager module (pages, components, api.js)
  test/                  render tests for every screen
server/                  Node + Express API
  src/core/              config, db, auth, errors, audit, notifications
  src/orders/            customers, catalog, sales-orders, pricing, invoices,
                         deliveries, adjustments, dashboard, reports, audit-view
  src/dev/               stands in for the other modules while they are built
  tests/                 pricing and full API tests (in-memory PostgreSQL)
database/                migrations, functions_triggers, seeds — run in Supabase
```

### In the group repository

The folders move, the code does not change:

| Here                                | In `lathpandura/`   |
| ----------------------------------- | ------------------- |
| this folder's client files + `src/` | `web/client/`       |
| `server/`                           | `web/server/`       |
| `database/`                         | `database/`         |
| the guides and the plan             | `docs/`             |

So this module's screens land in `web/client/src/modules/orders/` beside
`fleet/`, `admin/`, `warehouse/` and `finance/`, and its API lands in
`web/server/src/orders/` beside `core/` and `middleware/`. The client never
reads anything outside its own folder, and the server finds the SQL folder by
searching upwards for it (`server/src/core/databaseDir.js`), so both layouts
work: the 59 server tests were run with the server at `server/` and again
with it at `web/server/`, and pass in both.

## Checks

```bash
npm test && npm run lint && npm run build     # client
cd server && npm test && npm run lint         # API + SQL
```

## Rules this code follows

- Money is calculated **only** on the server, with `decimal.js`, never in the browser.
- Prices, discounts and VAT are frozen on the order lines when an order is confirmed.
- One module writes one status column; everyone else reads it.
- Every change that matters is written to an append-only audit log the database itself protects.
- The access token lives in memory only; the refresh token is an httpOnly cookie.
