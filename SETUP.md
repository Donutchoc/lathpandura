# Order Management Module — setup

Every command here is one **you** run. Nothing in this project runs git or
database commands by itself.

The module is made of these parts:

| Here now                                                  | What it is             | In the group repository |
| --------------------------------------------------------- | ---------------------- | ----------------------- |
| this folder's root (`src/`, `index.html`, `package.json`, `vite.config.js`, `vitest.config.js`, `eslint.config.js`, `public/`) | React client | `web/client/` |
| `server/`                                                 | Node + Express API     | `web/server/`           |
| `database/`                                               | SQL files for Supabase | `database/`             |
| `README.md`, `SETUP.*`, `TESTING.*`, `ORDER_MODULE_PLAN.*` | the guides and the plan | `docs/`                |

The code does not care which of the two layouts it sits in: nothing in the client
reaches outside its own folder, and the server finds `database/` by looking
upwards for it (`server/src/core/databaseDir.js`).

---

## 1. Install the packages (once)

```bash
cd "<this folder>"
npm install

cd server
npm install
cd ..
```

---

## 2. Try the whole app WITHOUT Supabase (fastest first run)

The server can run on a PostgreSQL that lives inside Node, built from the same
SQL files you will later run in Supabase. Use this to see every screen working
before the database exists. **Data is lost when you stop the server.**

Terminal 1:

```bash
cd server
npm run dev:memory
```

Terminal 2:

```bash
npm run dev
```

Open <http://localhost:5173> and sign in with `order` / `Order@2026`.

When you are ready for the real database, continue below.

---

## 3. Create the Supabase database

1. Go to <https://supabase.com> → **New project**.
   - Name: `lathpandura-dms` (the group can share one project — see Q12 in the plan).
   - Choose a strong database password and **save it in your password manager**.
   - Region: Singapore (closest to Sri Lanka).
2. Wait until the project is ready.

### Run the SQL files in this order

Open **SQL Editor** in the Supabase dashboard. For each file below: open the
file from this project, copy all of it, paste it into a new query, press **Run**.
Wait for "Success" before the next one.

| # | File                                                              | What it creates                                  |
| - | ----------------------------------------------------------------- | ------------------------------------------------ |
| 1 | `database/migrations/20261205_01_core.sql`                        | roles, users, sessions, audit log, notifications  |
| 2 | `database/migrations/20261205_02_stub_master_data.sql`            | **temporary** areas, routes, products, stock, vehicles, drivers |
| 3 | `database/migrations/20261205_03_orders_customers.sql`            | customers, channels, customer types               |
| 4 | `database/migrations/20261205_04_stub_pricing_rules.sql`          | **temporary** discounts, free-issue schemes       |
| 5 | `database/migrations/20261205_05_orders_sales_orders.sql`         | sales orders, order items, status history         |
| 6 | `database/migrations/20261205_06_orders_invoices_deliveries_adjustments.sql` | invoices, deliveries, adjustments      |
| 7 | `database/functions_triggers/20261205_01_functions_triggers.sql`  | document numbering, stock reserve/release, audit lock |
| 8 | `database/seeds/20261205_01_dev_seed.sql`                         | demo users, products, customers, discounts        |

Every file can be run again safely (they use `if not exists`), so a repeat run
does no harm.

**The files marked temporary** stand in for tables that other team members own
(Admin, Warehouse, Finance, Fleet). When their real tables exist, delete the two
stub files and keep the rest. The API reads those tables only through
`server/src/orders/integrations/`, so only that folder needs changing.

### Check it worked

Run this in the SQL Editor — you should get 8 users and 14 products:

```sql
select (select count(*) from users) as users,
       (select count(*) from products) as products,
       (select count(*) from customers) as customers;
```

---

## 4. Point the server at Supabase

`server/.env` already exists with a generated token secret. Open it and fill in
`DATABASE_URL`:

1. Supabase dashboard → **Connect** (top of the page) → **Session pooler**.
2. Copy the connection string. It looks like
   `postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
3. Replace `[YOUR-PASSWORD]` with your database password.
   If the password contains `@ : / # ? &`, you must URL-encode those characters
   (for example `@` becomes `%40`).
4. Paste it as the value of `DATABASE_URL` in `server/.env`.

Never commit `server/.env`, never paste the password into a chat or a document.
`.gitignore` already blocks it.

Start it:

```bash
cd server
npm run dev
```

You should see `API ready on http://localhost:4000/api/v1 (development)`.
Check <http://localhost:4000/api/v1/health> → `{"status":"ok","database":"connected"}`.

Then in another terminal:

```bash
npm run dev
```

---

## 5. Demo logins

All of these come from the seed file. Change them before any public demo.

| Username     | Password         | Role                | Can use                        |
| ------------ | ---------------- | ------------------- | ------------------------------ |
| `order`      | `Order@2026`     | Order Manager       | **your module** (`/orders/...`) |
| `salesrep`   | `Sales@2026`     | Sales Representative | placeholder page               |
| `salesrep2`  | `Sales@2026`     | Sales Representative | placeholder page               |
| `warehouse`  | `Warehouse@2026` | Warehouse Manager   | placeholder page               |
| `finance`    | `Finance@2026`   | Finance Manager     | placeholder page               |
| `fleet`      | `Fleet@2026`     | Fleet Manager       | placeholder page               |
| `admin`      | `Admin@2026`     | Administrator       | placeholder page               |

To add a user by hand, make a password hash first:

```bash
cd server
npm run hash-password -- "SomePassword@2026"
```

Then insert the user in the Supabase SQL Editor with that hash.

---

## 6. Playing the other modules (for testing)

Your module shows what Warehouse, the mobile app and Finance do, but it must
never write their data. Until those modules exist, two tools stand in for them.

### In the browser (easiest)

Start the server with the simulator switched on:

- `npm run dev:memory` already switches it on, or
- add `DEV_SIMULATOR=true` to `server/.env` and use `npm run dev`.

A **Test simulator** button then appears at the bottom left of the app. It can
move an order through the warehouse, record a delivery as the sales rep, raise an
adjustment request, and set the Finance statuses. It is never available when
`NODE_ENV=production`, and the server test suite checks that the routes are off
by default.

### From the command line (needs the Supabase database)

```bash
cd server

# Warehouse moves an order along
npm run simulate -- warehouse SO-2026-000001 picking
npm run simulate -- warehouse SO-2026-000001 packed
npm run simulate -- warehouse SO-2026-000001 packed --short   # issue one unit less

# The mobile app records the delivery
npm run simulate -- delivery DLV-2026-000001 dispatched
npm run simulate -- delivery DLV-2026-000001 delivered
npm run simulate -- delivery DLV-2026-000001 partially_delivered

# A sales rep asks to change an invoice
npm run simulate -- adjustment INV-2026-000001              # asks for fewer units
npm run simulate -- adjustment INV-2026-000001 --increase   # asks for more units

# Finance checks and pays the invoice
npm run simulate -- finance INV-2026-000001 verified
npm run simulate -- finance INV-2026-000001 paid
```

Run `npm run simulate` with no arguments to see this list again. The script talks
to the database in `server/.env`, so it cannot be used with `npm run dev:memory`
(that database lives inside the running server) — use the browser panel there.

## 7. Tests and checks

```bash
# server: pricing engine + API tests, on an in-memory PostgreSQL
cd server
npm test        # 59 tests
npm run lint

# client: renders every screen with server-shaped data
cd ..
npm test        # 21 tests
npm run lint
npm run build
```

The server tests load every file from `database/`, so they also prove the SQL is
valid before you paste it into Supabase.

---

## 8. Git (you run these)

The project is not a git repository yet. When the group repo exists:

```bash
# first time, in this folder
git init
git add .
git commit -m "Order Management module: client, API and database"

# connect to the group repo
git remote add origin <group-repo-url>
git fetch origin
git checkout -b feature/order-management

# move the folders to the group structure before pushing:
#   this folder's client files  -> web/client/      (src/, index.html, package.json,
#                                                    vite.config.js, vitest.config.js,
#                                                    eslint.config.js, public/)
#   server/                     -> web/server/
#   database/                   -> database/
#   README.md, SETUP.*, TESTING.*, ORDER_MODULE_PLAN.*  -> docs/
# never copy node_modules/, dist/ or server/.env
# then run `npm install` once inside web/client and once inside web/server
git push -u origin feature/order-management
```

Check `git status` before every commit and make sure `web/server/.env` is **not**
listed. If it ever appears, stop and tell the team before pushing. The group
`.gitignore` must contain a bare `.env` line (no leading slash) so that it is
ignored at any depth.

---

## 9. Troubleshooting

| What you see                                       | What to do                                                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `Invalid server configuration ... DATABASE_URL`     | `DATABASE_URL` is empty in `server/.env`.                                     |
| `password authentication failed`                    | Wrong password, or special characters not URL-encoded.                        |
| `self-signed certificate` / SSL error               | Keep `DB_SSL=true`; if your network blocks it, see the notes in `.env.example`. |
| `relation "users" does not exist`                   | The SQL files were not run, or not all of them. Run them in order.            |
| `Port 4000 is already in use`                       | Another server is running. Stop it, or change `PORT` in `server/.env`.         |
| Login says "Cannot reach the server"                | The API is not running, or it is not on port 4000.                            |
| Login works but every page says "Please sign in"    | The client must be opened on `http://localhost:5173` (the proxy keeps the cookie on one origin). |
