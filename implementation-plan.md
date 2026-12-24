# EasyPOS — Complete Project Implementation Plan

**Project:** EasyPOS — Centralized Retail Point-of-Sale and Inventory Management System  
**Course / Context:** Software Configuration Management (SWEG5103) — Section B, Group 3  
**Stack:** Django 5.1 + DRF + SimpleJWT + PostgreSQL/SQLite | React 18 + TypeScript + Vite + TanStack Router + TanStack Query (fetch API) + Tailwind CSS v4 + shadcn/ui | Nginx + Docker Compose

---

## 1. Architecture & Target System Design

```text
Browser ──► Nginx (:80) / Vite Dev (:5173)
              ├── /api/*    ──► Django + DRF + Gunicorn (:8000) ──► PostgreSQL (:5432)
              ├── /admin/*  ──► Django Admin + WhiteNoise
              └── /*        ──► React + TanStack Router SPA
```

### Core Configuration Principles
- **Flat Service Layout:** `backend/`, `frontend/`, `nginx/`, `docs/`, `releases/` at repository root.
- **Environment Separation:** `backend/.env` and `frontend/.env` (from respective `.env.example` templates); production credentials injected via Docker Secrets (`/run/secrets/*` and `*_FILE` env vars, with `secrets/` gitignored).
- **Protected Integration Branches:** `main`, `master`, and `prod` accept changes exclusively via Pull Requests verified by `.github/workflows/ci.yml` and `.github/workflows/branch-policy.yml`.

---

## 2. Current Status (2026-12-24, `main` at `5bf7b51`)

| Module | Area | Status | Next step |
| :--- | :--- | :--- | :--- |
| **1** | Authentication & accounts | Merged (PR #4, #5) | Move profile and workspace into the new settings pages |
| **2** | Product catalog & inventory | Merged (PR #3), **with access-control defects** | Fix the defects in section 6.2 first |
| **3** | Point of sale & checkout | Core flow works | Barcode entry, optional customer name |
| **4** | Receipts & reports | Only a 50-row sales list and today's totals exist | Receipt search/details, print, reports, CSV |
| **5** | Dashboard, shifts & integration | Basic dashboard and an outdated top-bar layout exist | New app shell, role-aware UI, shifts, help page, integration tests |

- The screens in this repository already read live data from the API. No sample operational data remains in `frontend/src`; `seed_data` creates demo records in the database only.
- All 31 backend tests pass, but they do not cover the inventory defects in section 6.2.
- The frontend has no working automated tests: `npm test` calls Jest without TypeScript support, and CI runs only the build.

### Build order
One developer builds everything, so work top to bottom. Each step belongs to one module and gets its own branch and pull request, started from an updated `main` after the previous one is merged. The app stays usable after each step.

| # | Module | Branch (`johngech/…`) | Work | Details | Status |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | 2 | `module-2-inventory-isolation` | Fix access control; give each store its own categories and barcodes | 6.2 | In progress |
| **2** | 5 | `module-5-app-shell` | Theme, shared components, sidebar, top bar, profile menu | 5.3–5.5 | |
| **3** | 1 | `module-1-accounts` | Settings pages (profile, security, store, team); restyle sign-in pages | 5.6, 5.7 | |
| **4** | 2 | `module-2-inventory-ui` | Restyle products and inventory; hide edit actions from cashiers | 5.7, 6.2 | |
| **5** | 3 | `module-3-checkout` | Restyle point of sale; barcode entry; optional customer name | 5.7, 6.3 | |
| **6** | 4 | `module-4-receipts` | Receipt search, details, and print | 6.4 | |
| **7** | 5 | `module-5-shifts` | Open and close a cash drawer | 6.5 | |
| **8** | 4 | `module-4-reports` | Sales report, CSV, and the finished overview page | 5.7, 6.4 | |
| **9** | 5 | `module-5-release` | Help page, final checks, SCM documents, release `EPOS-BL-001` | 6.5, 7–9 | |

If time runs short, cut in this order: CSV export, customer name, help page. Do not cut steps 1, 6, or 9.

---

## 3. Scope & Ownership

EasyPOS is a small-to-medium university project: a complete, working point-of-sale system for small shops, not a large SaaS platform. Prefer the simplest solution that works correctly.

**Yohannes Getachew** builds, integrates, and ships the application. The five-member work split is kept as five modules so that nothing in it is missed. Team SCM roles stay as listed in `README.md`.

| Module | Area | Primary code | Deliverable |
| :---: | :--- | :--- | :--- |
| **1** | Authentication & accounts | `apps/accounts`, sign-in pages, `routes/settings` | Secure account flow with profile and workspace settings |
| **2** | Products & inventory | `apps/inventory`, `routes/{products,inventory}` | Stock that stays accurate after refresh and across users |
| **3** | Checkout | `apps/sales`, `routes/checkout` | Reliable checkout connected to inventory |
| **4** | Receipts & reports | `apps/sales`, `apps/reconciliation`, `routes/{receipts,reports}` | Receipts and reports that match recorded sales |
| **5** | Overview, shifts & integration | `apps/reconciliation`, `routes/{index,shifts,help}`, app shell | A cohesive app with a working store workflow |

**Out of scope:** online payments, refunds and voids, tax, discounts, multiple stores per user, registers, shift scheduling, suppliers, customer accounts, notifications, dark mode, and offline use.

---

## 4. Data Model & Rules

| Record | Exists today | Planned change | Module |
| :--- | :--- | :--- | :--- |
| Workspace | `Workspace`, `WorkspaceMembership.role` (`owner`, `manager`, `cashier`) | None | 1 |
| Product / SKU | `sku` (unique per workspace), `barcode`, `unit_price`, `is_active` | Make `barcode` unique per workspace, not globally | 2 |
| Category | `name`, `slug` (global to all stores) | Add `workspace`; make `name` and `slug` unique per workspace | 2 |
| Stock quantity | `Product.stock`, `low_stock_threshold`, `StockMovement` | None | 2 |
| Sale | `workspace`, `receipt_number`, `cashier`, `total`, `currency`, `payment_method`, `created_at` | Add `customer_name` (optional text; blank means walk-in) and `shift` (nullable) | 3, 5 |
| Sale items | `sku`, `product_name`, `quantity`, `unit_price`, `subtotal`, copied at time of sale | None | 3 |
| Receipt | The `Sale` record, identified by `receipt_number` | No separate table | 4 |
| Shift | — | `CashierShift` (section 6.5) | 5 |

Only completed sales are saved, so every saved sale is paid. Receipts show "Paid" without a separate status field.

### Rules
1. **Workspace scoping:** every query for store data filters by `get_user_workspace(request.user)`. Another store's record returns `404`, or a validation error when named in a request body.
2. **Roles are enforced on the server** with `require_workspace_roles()`. Hiding a button is only a convenience.
3. **Checkout deducts stock one way:** lock the products with `select_for_update()`, validate every line, create the `Sale`, then call `deduct_stock_for_sale()`, all inside one `transaction.atomic()`. Any failure leaves both stock and sales unchanged.
4. **Stock changes only through the services** in `apps/inventory/services.py`, and each one writes a `StockMovement`. Sale movements store the receipt number in `reference`.
5. **Receipts and reports read `Sale` and `SaleItem`.** Never recalculate past sales from current product prices.
6. **Day boundaries use the store's timezone.** `TIME_ZONE` is `UTC` today, so "today" starts at 03:00 in Addis Ababa. Change it to `Africa/Addis_Ababa` with the reports work.

### Role access

| Area | Owner | Manager | Cashier |
| :--- | :---: | :---: | :---: |
| View products, checkout, receipts, help | Yes | Yes | Yes |
| Edit products, categories, and stock | Yes | Yes | No |
| Reports, reconciliation, CSV export | Yes | Yes | No |
| Open and close own shift | Yes | Yes | Yes |
| View all shifts | Yes | Yes | No |
| Manage members | Yes | Cashiers only | No |
| Edit workspace settings | Yes | No | No |

---

## 5. Product Design & App Shell

EasyPOS is a complete store management system, not a demo. Each screen should make its purpose and next action obvious, and show only real data.

### 5.1 Design direction
The reference screenshots are in `frontend/.design/`, which is deliberately gitignored. This section is the written version of what to build.

**Keep from the references:** left sidebar with grouped links, blue primary color on a light gray canvas, white bordered cards, page title with one main action, colored stock-status labels, and a separate account area.

**Do not copy:**

| In the references | Build instead |
| :--- | :--- |
| "Demo environment", "Sample retail data", "Payments are in demo mode" | Remove; no demo wording in the product |
| Fixed trends that disagree (`+8.2%` beside `12.8%`; low stock shown as 3 and 4) | Real figures from the API, with no trend percentages |
| `$` amounts | `ETB` through `formatMoney()` |
| Store switcher | Store name only; the app supports one store per user |
| "Store is open", registers, scheduled shifts | The signed-in user's real shift status; the other two are out of scope |
| Tax at 8% | No tax line until the team agrees on tax rules |
| Card brand and last digits | Payment method only: cash, card, or mobile money |
| Profile in both the sidebar and top bar; Help listed twice | One profile menu (top right) and one Help link (sidebar) |
| Serif headings on account pages, very small pale text | Geist everywhere; body text at least 14px, supporting text at least 12px, WCAG AA contrast |
| Account pages outside the main layout | Settings pages inside the same shell |
| Charts and card rows that leave empty space | Content fills its grid at every screen size |

### 5.2 Navigation map

| Group | Link | Route | Visible to |
| :--- | :--- | :--- | :--- |
| — | Overview | `/` | Everyone |
| **Sell** | Point of sale | `/checkout` | Everyone |
| | Receipts | `/receipts` | Everyone |
| | Shifts | `/shifts` | Everyone (cashiers see their own) |
| **Stock** | Products | `/products` | Everyone (cashiers read only) |
| | Inventory, with a low-stock count | `/inventory` | Everyone (cashiers read only) |
| **Manage** | Reports | `/reports` | Owner, manager |
| | Team | `/settings/team` | Owner, manager |
| | Store settings | `/settings/store` | Owner |
| Bottom | Help | `/help` | Everyone |

- **Profile menu (top right):** name, email, and role, then Profile, Security, and Sign out.
- **Old routes:** remove `/profile` and `/workspace` when settings replace them, and `/reconciliation` when receipts and reports replace it.
- Show a link only when its page exists.

### 5.3 Theme
- [ ] Replace the neutral gray tokens in `frontend/src/index.css` with the new palette. Starting values: primary `#2259DB`, canvas `#F7F8FC`, card `#FFFFFF`, text `#1F2937`. Also set the matching `--sidebar-*`, `--ring`, and `--chart-*` tokens.
- [ ] Add `success` and `warning` tokens so stock and shift labels stop using one-off colors.
- [ ] Use tokens only in components; no hard-coded colors.
- [ ] Light mode only.

### 5.4 Shared components (`frontend/src/components/`)
- [ ] Add the shadcn/ui components needed: sidebar (with the parts it depends on), avatar, and label. Check current docs before adding them.
- [ ] Build `PageHeader` (title, description, main action), `StatCard`, `EmptyState`, and `ErrorState`.
- [ ] Every page has loading, empty, error, and success states. Destructive actions ask for confirmation.

### 5.5 App shell
- [ ] Replace `app-header.tsx` with `app-sidebar.tsx`, `app-topbar.tsx`, and `user-menu.tsx`, rendered from `routes/__root.tsx` for signed-in pages only.
- [ ] Define links and their allowed roles in one list, used by both the sidebar and the route guards.
- [ ] Sidebar opens as a drawer on small screens, using the shadcn/ui default behavior.
- [ ] Remove the "API OK" label; show a banner only when the server is unreachable.
- [ ] Sign-in, registration, and password pages use a separate centered layout without the sidebar.
- [ ] Mark the current page, and keep links and menus usable by keyboard.

### 5.6 Settings area (`routes/settings/`)

| Page | Contents | API |
| :--- | :--- | :--- |
| `/settings/profile` | Name and email; changing the email requires verifying it again | Exists |
| `/settings/security` | Change password, sign out | Exists |
| `/settings/store` | Store name and description | Exists |
| `/settings/team` | Add members, change roles, remove members | Exists |

This splits today's `profile.tsx` (275 lines) and `workspace.tsx` (379 lines) into focused pages. Their API calls move from `lib/api-client.ts` into `settings/-api.ts` and `-queries.ts`. No backend work is needed.

### 5.7 Page redesign

| Page | Main purpose | Key changes | Module |
| :--- | :--- | :--- | :--- |
| Overview | "How is the store doing, and what needs attention?" | Sales, transactions, average sale, low stock; sales chart; current shift; recent sales. Finished last, once shifts and reports exist | 5 |
| Point of sale | Complete a sale quickly | Focused search/scan field, category filter, product grid, fixed cart with a large charge button | 3 |
| Products | Manage what the store sells | Clear table, filters, add/edit form, category management | 2 |
| Inventory | Know what to restock and do it | Status counts that filter the table, stock actions, movement history | 2 |
| Receipts, Reports | Find a sale; understand performance | Built new in this design | 4 |
| Shifts, Help | Open/close a drawer; get help | Built new in this design | 5 |
| Sign-in pages | Get into the store | Centered layout, consistent form and error styles | 1 |

**Redesign is done when:** no page uses the old top bar, no demo wording or invented figures remain, each role sees only its own links, and every page works on a phone and a desktop screen.

---

## 6. Modules

### 6.1 Module 1 — Authentication and Accounts
- [x] Sign-up with email OTP, sign-in, sign-out with refresh-token blacklisting, and password reset.
- [x] Protected pages: every route needs sign-in unless listed in `PUBLIC_PATHS`.
- [x] Profile editing and password change (`/profile`).
- [x] Private workspace, member management, and roles (`/workspace`).
- [ ] Build the settings area (section 5.6); no navigation link reaches `/profile` or `/workspace` today.
- [ ] Restyle the sign-in, registration, verification, and password pages (section 5.7).

**Done when:** a new user can register, verify, sign in, edit their profile, change their password, and add a cashier using only on-screen navigation.

### 6.2 Module 2 — Product Catalog and Inventory
- [x] Product add, edit, search, archive/restore, and category management.
- [x] Receiving, restock, and correction movements with history.
- [x] In stock, Low stock, and Sold out labels, plus low-stock alerts.

**Fix first. Each was reproduced against the current code:**
- [ ] **Cross-store stock changes:** `apply_stock_adjustment()` finds products by SKU without a workspace filter, so a user can change another store's stock. If two stores share a SKU, it can adjust the wrong one.
- [ ] **Cashiers can adjust stock:** `StockMovementViewSet` defines `create()` twice, and the second definition discards the role check.
- [ ] **Stock history and alerts leak across stores:** `StockMovementViewSet.get_queryset()` and `InventoryAlertsView` are not workspace-scoped.
- [ ] **Cashiers can rename and delete categories:** only category creation checks the role.

**Then:**
- [ ] Restyle the products and inventory pages (section 5.7), hiding edit actions from cashiers.
- [ ] Scope categories and barcodes per workspace (section 4), with a data migration for existing rows and matching serializer checks.
- [ ] Add regression tests for two stores sharing a SKU, and for cashier writes to stock and categories.

**Done when:** no inventory endpoint reads or changes another store's data, cashier writes return `403`, and stock is unchanged after a refresh or when viewed by another user in the same store.

### 6.3 Module 3 — Point of Sale and Checkout
- [x] Product search, cart, quantity controls, totals, and payment method.
- [x] Server rejects sold-out or insufficient stock; stock changes only when checkout succeeds.
- [ ] Restyle the point-of-sale page (section 5.7).
- [ ] Barcode entry: an exact barcode match plus Enter adds the item and clears the field, which also suits USB scanners. Search already matches barcodes.
- [ ] Optional customer name field in the cart, saved on the sale and shown on the receipt.
- [ ] Refresh cart stock limits when product data changes. The cart currently keeps the stock level from when the item was added.
- [ ] Tests: two checkouts competing for the last unit (on PostgreSQL, because SQLite ignores row locks), and a failed multi-item checkout that leaves all stock unchanged.

**Done when:** a cashier can scan products and check out; stock never goes negative; and a failed checkout records nothing.

### 6.4 Module 4 — Receipts and Reports
- [x] Basic recent sales list (latest 50) and today's totals on `/reconciliation`.
- [ ] Transaction history: extend `GET /api/sales/` with pagination, `search` (receipt number, customer, cashier), `date_from`, and `date_to`.
- [ ] Receipt details: `GET /api/sales/<receipt_number>/` and `/receipts/<receipt_number>`.
- [ ] Printable receipt using `window.print()` and `@media print`, available after checkout and from history.
- [ ] Sales report: `GET /api/reconciliation/reports/sales/?date_from=&date_to=` returning total revenue, transaction count, average sale, daily totals, and best-selling products; shown at `/reports`.
- [ ] CSV export: `GET /api/reconciliation/export/` for the same date range.
- [ ] Set the store timezone (section 4, rule 6).
- [ ] Tests: report totals equal the sum of the matching sales, date boundaries are correct, and other stores' sales never appear.

**Done when:** any completed sale can be found, opened, and printed, and the report, CSV, and receipts agree for the same date range.

### 6.5 Module 5 — Dashboard, Team Shifts, and Integration
- [x] Dashboard with live metrics and low-stock list, and shared navigation.
- [ ] Theme, shared components, and app shell (sections 5.3–5.5).
- [ ] Role-aware navigation, buttons, and route guards following the table in section 4. Currently every role sees every link.
- [ ] Cashier dashboard: the page loads the manager-only summary, so cashiers get a `403` error. Show them their shift and a checkout shortcut instead.
- [ ] Shifts: `CashierShift` with `workspace`, `cashier`, `opened_at`, `closed_at`, `opening_float`, `expected_cash`, `counted_cash`, `variance`, `status` (`open`, `closed`), and `notes`. Allow one open shift per cashier in a workspace.
  - `POST /api/reconciliation/shifts/open/`, `POST /api/reconciliation/shifts/close/`, `GET /api/reconciliation/shifts/current/`, and `GET /api/reconciliation/shifts/` (owner and manager).
  - `expected_cash` = `opening_float` + the shift's paid cash sales; `variance` = `counted_cash` − `expected_cash`.
  - Checkout links the sale to the cashier's open shift. Checkout still works with no open shift.
- [ ] Shift screen (`/shifts`), a short static help page (`/help`), and the redesigned overview (section 5.7).
- [ ] Add each new page to the navigation as it is merged (section 5.2).

**Done when:** each role sees only pages it can use, and the full store workflow passes end to end.

---

## 7. Final Testing

Write backend tests with each feature. Before release, run this scenario by hand.

**Main scenario:**
1. An owner registers, verifies their email, and adds a manager and a cashier.
2. The manager creates a product with a barcode and receives stock.
3. The cashier opens a shift, scans the product, and completes a cash sale.
4. Stock drops by the quantity sold, and the movement references the receipt number.
5. The receipt can be found, opened, and printed.
6. The report and CSV for that day include the sale with the same total.
7. The cashier closes the shift, and expected cash matches the sale plus the opening float.

**Also check:**
- Overselling is rejected and records nothing.
- Cashiers are blocked from manager actions both in the UI and through the API.
- A second store cannot see or change any of the first store's data.

**Automation:**
- Replace the non-working Jest script with Vitest and a small set of tests: cart totals and limits, and role-based navigation. Run them in CI.
- Run the scenario once on the production Compose stack before release.

---

## 8. SCM Documentation & Release Baseline (`EPOS-BL-001`)

These three files are currently empty:
- `docs/requirements/SRS.md`: functional and non-functional requirements mapped to the five modules.
- `docs/design/SAD.md`: architecture, ER diagram, API contract, and deployment topology.
- `releases/EPOS-BL-001/baseline_manifest.md`: Configuration Item register, versions, commit SHAs, and verification evidence.

Keep them short and accurate to what was built.

---

## 9. Definition of Done

**Every pull request:**
- `backend/.venv/bin/python backend/manage.py check` and `makemigrations --check --dry-run` are clean.
- `backend/.venv/bin/python backend/manage.py test tests --verbosity=2` passes, including new tests for the change.
- `npm --prefix frontend run build` passes, and frontend tests pass once section 7 automation is in place.
- `docker compose config --quiet` and `docker compose -f docker-compose.dev.yml config --quiet` pass.
- New store data is workspace-scoped, with a test proving another store cannot access it.
- `CHANGELOG.md` is updated, and the change is merged through a pull request with passing CI.
- The pull request says what is complete, how to test it, and any known limitations.
