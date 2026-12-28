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

## 2. Current Status (2026-12-26, after PR #13)

| Module | Area | Status | Next step |
| :--- | :--- | :--- | :--- |
| **1** | Authentication & accounts | Merged (PR #4, #5); rebuilt in step 3 (PR #8) | Done |
| **2** | Product catalog & inventory | Merged (PR #3); access-control defects fixed in step 1 (PR #6); pages rebuilt in step 4 (PR #9) | Done |
| **3** | Point of sale & checkout | Rebuilt in step 5 (PR #10) | Done |
| **4** | Receipts & reports | Receipts and CSV built in step 6 (PR #11); reports built in step 8 (PR #13) | Done |
| **5** | Dashboard, shifts & integration | Layout, role-aware navigation (PR #7), and overview charts (PR #9) merged; shifts built in step 7 (PR #12); help page built in step 9 | Full scenario on the production stack |

- The screens in this repository already read live data from the API. No sample operational data remains in `frontend/src`. There are no demo accounts: people sign up, and `seed_data --username <name>` can add sample products to their store.
- All 127 backend tests pass; the two for competing checkouts and shifts need PostgreSQL, so CI, which uses SQLite, skips them. The checkout, API, inventory, and reconciliation tests were also run on PostgreSQL during step 5.
- All 34 frontend tests (Vitest) pass. They cover the cart, the pages each role can open, barcode entry, store days, and money fields, and run in CI.

### What's left
Eight of the nine steps are merged. Step 9 has two pull requests:

1. **Help and tests (ready for review):** help page, and working frontend tests in CI.
2. **Release:** the full scenario on the production stack, the three SCM documents (still empty), and release `EPOS-BL-001`.

Section 6 has the details of each.

### Build order
One developer builds everything, so work top to bottom. Each step belongs to one module and gets its own branch and pull request, started from an updated `main` after the previous one is merged. The app stays usable after each step.

| # | Module | Branch (`johngech/…`) | Work | Details | Status |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | 2 | `inventory-security` | Fix access control; give each store its own categories and barcodes | 6.2 | Merged (PR #6) |
| **2** | 5 | `app-layout` | Theme, shared components, top bar, sidebar, footer, profile menu | 5.3–5.5 | Merged (PR #7) |
| **3** | 1 | `account-and-settings` | Rebuild authentication; settings pages; restyle sign-in pages; no demo accounts | 5.6, 5.7, 6.1 | Merged (PR #8) |
| **4** | 2 | `products-and-inventory` | Restyle products and inventory; hide edit actions from cashiers; move `apps/inventory/services.py` into models and managers; category pages; charts | 5.7, 6.2 | Merged (PR #9) |
| **5** | 3 | `checkout` | Restyle point of sale; barcode entry; optional customer name | 5.7, 6.3 | Merged (PR #10) |
| **6** | 4 | `receipts` | Receipt search, details, print, and CSV export; store timezone | 6.4 | Merged (PR #11) |
| **7** | 5 | `shifts` | Open and close a cash drawer | 6.5 | Merged (PR #12) |
| **8** | 4 | `reports` | Sales report and the finished overview page | 5.7, 6.4 | Merged (PR #13) |
| **9** | 5 | `help-and-tests`, `release` | Help page, frontend tests, final checks, SCM documents, release `EPOS-BL-001` | 6.5, 7–9 | Help and tests ready for review |

If time runs short, cut the help page first. Do not cut steps 1, 6, or 9.

---

## 3. Scope & Ownership

EasyPOS is a small-to-medium university project: a complete, working point-of-sale system for small shops, not a large SaaS platform. Prefer the simplest solution that works correctly.

**Yohannes Getachew** builds, integrates, and ships the application. The five-member work split is kept as five modules so that nothing in it is missed. Team SCM roles stay as listed in `README.md`.

| Module | Area | Primary code | Deliverable |
| :---: | :--- | :--- | :--- |
| **1** | Authentication & accounts | `apps/accounts`, sign-in pages, `routes/settings` | Secure account flow with profile and workspace settings |
| **2** | Products & inventory | `apps/inventory`, `routes/dashboard/{products,inventory}` | Stock that stays accurate after refresh and across users |
| **3** | Checkout | `apps/sales`, `routes/dashboard/checkout` | Reliable checkout connected to inventory |
| **4** | Receipts & reports | `apps/sales`, `apps/reconciliation`, `routes/dashboard/{receipts,reports}` | Receipts and reports that match recorded sales |
| **5** | Overview, shifts & integration | `apps/reconciliation`, `routes/dashboard/{index,shifts}`, `routes/{index,help}`, app shell | A cohesive app with a working store workflow |

**Out of scope:** online payments, refunds and voids, tax, discounts, registers, shift scheduling, suppliers, customer accounts, notifications, dark mode, and offline use.

---

## 4. Data Model & Rules

| Record | Exists today | Planned change | Module |
| :--- | :--- | :--- | :--- |
| Workspace | `Workspace`, `WorkspaceMembership.role` (`owner`, `manager`, `cashier`) | None | 1 |
| Product / SKU | `sku` and `barcode` (unique per workspace), `description`, `unit_price`, `is_active` | `cover_image` added, and `ProductImage` for up to 4 more pictures | 2 |
| Uploaded picture | None | `UploadedImage`: Cloudinary's `asset_id`, `public_id`, `version`, `format`, `width`, `height`, and `bytes`, with its store and who uploaded it. Products and profiles link to it | 2 |
| Category | `workspace`, `name`, `slug` (unique per workspace) | None | 2 |
| Stock quantity | `Product.stock`, `low_stock_threshold`, `StockMovement` | None | 2 |
| Sale | `workspace`, `receipt_number`, `cashier`, `total`, `currency`, `payment_method`, `created_at` | `customer_name` added (blank means walk-in). `shift` added (empty without an open shift) | 3, 5 |
| Sale items | `sku`, `product_name`, `quantity`, `unit_price`, `subtotal`, copied at time of sale | None | 3 |
| Receipt | The `Sale` record, identified by `receipt_number` | No separate table | 4 |
| Shift | `CashierShift` (section 6.5) | None | 5 |

Only completed sales are saved, so every saved sale is paid. Receipts show "Paid" without a separate status field.

### Rules
1. **Workspace scoping:** every query for store data filters by `get_user_workspace(request.user)`. Another store's record returns `404`, or a validation error when named in a request body.
2. **Roles are enforced on the server** with `require_workspace_roles()`. Hiding a button is only a convenience.
3. **Checkout deducts stock one way:** `Sale.objects.checkout()` locks the products with `select_for_update()`, validates every line, creates the `Sale`, then calls `StockMovement.objects.record_sale()`, all inside one `transaction.atomic()`. Any failure leaves both stock and sales unchanged.
4. **Stock changes only through `StockMovement.objects`** (`adjust()` and `record_sale()`), and each one writes a `StockMovement`. Sale movements store the receipt number in `reference`.
5. **Receipts and reports read `Sale` and `SaleItem`.** Never recalculate past sales from current product prices.
6. **Day boundaries use the store's timezone.** `TIME_ZONE` is `Africa/Addis_Ababa`; the database stores UTC.

7. **Every picture is uploaded to `POST /api/uploads/`,** which stores it on Cloudinary in `media/images/products/<store>/` or `media/images/profiles/<user>/`. Pictures can be up to 2 MB. The returned `id` is then saved on the product or profile, which accepts only its own store's or person's pictures.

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
The layout follows section 5.2, not the reference screenshots. The screenshots are in `frontend/.design/`, which is deliberately gitignored. This section is the written version of what to build.

**Keep from the references:** one primary color on a light canvas, white bordered cards, page title with one main action, colored stock-status labels, and a separate account area.

**Do not copy:**

| In the references | Build instead |
| :--- | :--- |
| "Demo environment", "Sample retail data", "Payments are in demo mode" | Remove; no demo wording in the product |
| Fixed trends that disagree (`+8.2%` beside `12.8%`; low stock shown as 3 and 4) | Real figures from the API, with no trend percentages |
| `$` amounts | `ETB` through `formatMoney()` |
| Store switcher in the top bar | Store name in the footer; people with several stores switch on `/settings/workspaces` |
| "Store is open", registers, scheduled shifts | The signed-in user's real shift status; the other two are out of scope |
| Tax at 8% | No tax line until the team agrees on tax rules |
| Card brand and last digits | Payment method only: cash, card, or mobile money |
| Profile in both the sidebar and top bar; Help listed twice | One profile menu (top right) and one Help link (footer) |
| Serif headings on account pages, very small pale text | Geist everywhere; body text at least 14px, supporting text at least 12px, WCAG AA contrast |
| Account pages outside the main layout | Settings pages inside the same shell |
| Charts and card rows that leave empty space | Content fills its grid at every screen size |

### 5.2 Layout and navigation

```text
[ logo                                    Dashboard  avatar v ]
[ sidebar tabs ] [               page                         ]
[ footer                                                      ]
```

The top bar holds the logo, which links to the homepage, the Products, About, and Dashboard tabs, and the profile menu. The homepage presents EasyPOS to new visitors. The products page and each product's page are public too: they show every store's products, with a search box, filters for category and date added, and sorting. Search in the top bar leads to the search box. Signed-out visitors see Get Started in the top bar, which opens the sign-in page. Only the store's team can go on from a product to its checkout. Every page for running the store is under `/dashboard`, where the sidebar shows them as grouped vertical tabs. Account settings, opened from the profile menu, have their own tabs, without a border. On phones, the tabs become a scrolling row above the page.

| Group | Tab | Route | Visible to |
| :--- | :--- | :--- | :--- |
| Logo | Homepage: what EasyPOS does, and the newest products | `/` | Anyone, signed in or not |
| About | What EasyPOS is and why it exists | `/about` | Anyone, signed in or not |
| Products | Every store's products, without a sidebar | `/products` | Anyone, signed in or not |
| | Product details, and its store with contact details | `/products/<id>` | Anyone, signed in or not |
| Top bar | Dashboard | `/dashboard` | Everyone |
| **Dashboard sidebar** | Overview | `/dashboard` | Everyone |
| **Sell** | Point of sale | `/dashboard/checkout` | Everyone |
| | Receipts | `/dashboard/receipts` | Everyone |
| | Shifts | `/dashboard/shifts` | Everyone (cashiers see their own) |
| | Reports | `/dashboard/reports` | Owner, manager |
| **Stock** | Products | `/dashboard/products` | Everyone (cashiers read only) |
| | Categories | `/dashboard/products/categories` | Owner, manager |
| | Inventory, with a low-stock count | `/dashboard/inventory` | Everyone (cashiers read only) |
| | Archived products | `/dashboard/products/archived` | Owner, manager |
| **Account settings** | Overview of all stores | `/settings/overview` | Owner, manager |
| | Workspaces | `/settings/workspaces` | Everyone (only the owner edits a store) |
| | Team | `/settings/team` | Owner, manager |
| | Roles | `/settings/roles` | Owner |
| | Profile | `/settings/profile` | Everyone |
| | Security | `/settings/security` | Everyone |

- **Profile menu (top right):** name and email linking to the profile, then Account Settings (opens the first page the user may see), Workspaces, and Sign out.
- **Above the sidebar:** the signed-in user's avatar, name, and email, linking to their profile. Phones use the profile menu instead.
- **Footer:** the same on every page: links, a newsletter box, and social links. Signed in, it also has the store name and a link to Help (`/help`).
- **Old routes:** `/settings/*` replaced `/profile` and `/workspace`. `/dashboard/receipts` and `/dashboard/reports` replaced `/dashboard/reconciliation`.
- Show a link only when its page exists.

### 5.3 Theme
- [x] Replace the neutral gray tokens in `frontend/src/index.css` with the new palette. Starting values: white top bar, primary teal `#0F766E`, very light teal `#E9F8F5` for the current tab, canvas `#F8F9FA`, card `#FFFFFF`, text `#1C2B2A`. Also set the matching `--ring`, and `--chart-*` tokens. (Later changed to the navy and green of the logo.)
- [x] Add `success` and `warning` tokens so stock and shift labels stop using one-off colors.
- [x] Use tokens only in components; no hard-coded colors.
- [x] Light mode only.

### 5.4 Shared components (`frontend/src/components/`)
- [x] Add the shadcn/ui components needed: avatar and skeleton.
- [x] Build `PageHeader` (title, description, main action), `StatCard`, `EmptyState`, and `ErrorState`.
- [ ] Every page has loading, empty, error, and success states. Destructive actions ask for confirmation. (Finish as each page is restyled.)

### 5.5 App shell
- [x] Build the header, sidebar, and footer in `routes/-layout/`, rendered from `routes/__root.tsx` for signed-in pages only.
- [x] Define links and their allowed roles in one list, used by the sidebar and the route guards.
- [x] The tabs are a compact group beside the page, always visible, and everything is centered in one block.
- [x] Remove the "API OK" label; show a banner only when the server is unreachable.
- [x] Sign-in, registration, and password pages use a separate centered layout without the navigation.
- [x] Mark the current page, and keep links and menus usable by keyboard.

### 5.6 Settings area (`routes/settings/`)

| Page | Contents | API |
| :--- | :--- | :--- |
| `/settings/profile` | Name, email, and phone number; a new email replaces the old one once its code is confirmed | Exists |
| `/settings/security` | Choose how to sign in, turn sign-in codes on or off, change password | Exists |
| `/settings/overview` | Workspaces, members, and sales across all stores the user runs (stock stays on `/dashboard`) | Exists |
| `/settings/workspaces` | List, switch, and create stores | Exists |
| `/settings/workspaces/<id>` | One store: details, name and description form for its owner, members | Exists |
| `/settings/team` | Search, filter, and page through members, add, change roles, deactivate, remove | Exists |
| `/settings/team/new` | Add a member | Exists |
| `/settings/team/<id>` | One member: details, status, last sign-in, history, change role, deactivate or activate, remove | Exists |
| `/settings/roles` | Each role and what it can do | Exists |

These pages replace `profile.tsx` and `workspace.tsx`. Their API calls moved from `lib/api-client.ts` into `settings/-api.ts` and `-queries.ts`.

### 5.7 Page redesign

| Page | Main purpose | Key changes | Module |
| :--- | :--- | :--- | :--- |
| Overview | "How is the store doing, and what needs attention?" | Sales, transactions, average sale, low stock, charts, the current shift, and recent sales | 5 |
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
- [x] Sign-up, sign-in by email, optional sign-in codes by text message, sign-out with refresh-token blacklisting, and password reset.
- [x] Protected pages: every route needs sign-in unless listed in `PUBLIC_PATHS`.
- [x] Profile editing and password change.
- [x] Private workspace, member management, and roles.
- [x] Build the settings area (section 5.6), opened from the profile menu.
- [x] Restyle the sign-in, registration, and password pages (section 5.7).
- [x] Sign in with an email. No demo accounts or prefilled passwords.
- [x] Limits on password guessing, codes, and reset emails.
- [x] A password change or reset signs out every other device; removing a member ends their sessions.
- [x] A new email takes effect only after its code is confirmed, and never changes a member's role or store.
- [x] People without a store see a page to create one.

**Done when:** a new user can register, sign in, edit their profile, change their password, and add a cashier using only on-screen navigation.

### 6.2 Module 2 — Product Catalog and Inventory
- [x] Product add, edit, search, archive/restore, and category management.
- [x] Receiving, restock, and correction movements with history.
- [x] In stock, Low stock, and Sold out labels, plus low-stock alerts.

**Access-control defects, fixed in step 1:**
- [x] **Cross-store stock changes:** `apply_stock_adjustment()` found products by SKU without a workspace filter.
- [x] **Cashiers could adjust stock:** a duplicate `create()` discarded the role check. All inventory writes now use `IsWorkspaceManagerOrReadOnly`.
- [x] **Stock history and alerts leaked across stores.**
- [x] **Cashiers could rename and delete categories.**

**Then:**
- [x] Restyle the products and inventory pages (section 5.7), hiding edit actions from cashiers.
- [x] Replace `services.py` with managers, and serve every inventory endpoint from a ViewSet.
- [x] Charts for owners and managers. Inventory: units in and out per day, and stock value by category. Products: best sellers, and products by category. Overview: daily sales, stock in and out, and sales by payment method.
- [x] Pages to view, add, and edit a product, pages for categories and archived products, and product descriptions.
- [x] Search and page through the stock history.
- [x] Scope categories and barcodes per workspace, with a data migration for existing rows.
- [x] Add regression tests for two stores sharing a SKU, and for cashier writes to stock and categories.

**Done when:** no inventory endpoint reads or changes another store's data, cashier writes return `403`, and stock is unchanged after a refresh or when viewed by another user in the same store.

### 6.3 Module 3 — Point of Sale and Checkout
- [x] Product search, cart, quantity controls, totals, and payment method.
- [x] Products shown in pages of 10.
- [x] Server rejects sold-out or insufficient stock; stock changes only when checkout succeeds.
- [x] Restyle the point-of-sale page (section 5.7).
- [x] Barcode entry: an exact barcode or SKU match plus Enter adds the item and clears the field, which also suits USB scanners. Search already matches barcodes.
- [x] Optional customer name field in the cart, saved on the sale and shown on the receipt.
- [x] The cart follows price and stock changes, and marks products that have run out.
- [x] Tests: checkouts competing for the last unit (on PostgreSQL, because SQLite ignores row locks), and a failed multi-item checkout that leaves all stock unchanged.

**Done when:** a cashier can scan products and check out; stock never goes negative; and a failed checkout records nothing.

### 6.4 Module 4 — Receipts and Reports
- [x] Today's totals on the overview.
- [x] Sales per day and by payment method for the last 14 days: `GET /api/reconciliation/daily/`.
- [x] Transaction history: extend `GET /api/sales/` with pagination, `search` (receipt number, customer, cashier), `date_from`, and `date_to`.
- [x] Receipt details: `GET /api/sales/<receipt_number>/` and `/dashboard/receipts/<receipt_number>`.
- [x] Printable receipt using `window.print()` and `@media print`, available after checkout and from history.
- [x] Sales report: `GET /api/reconciliation/reports/sales/?date_from=&date_to=` returning total revenue, transaction count, average sale, daily totals, and best-selling products for at most a year; shown at `/dashboard/reports`.
- [x] CSV export of the receipts that match the search and dates: `GET /api/sales/export/`.
- [x] Set the store timezone (section 4, rule 6).
- [x] Tests: report totals equal the sum of the matching sales, date boundaries are correct, and other stores' sales never appear.

**Done when:** any completed sale can be found, opened, and printed, and the report, CSV, and receipts agree for the same date range.

### 6.5 Module 5 — Dashboard, Team Shifts, and Integration
- [x] Dashboard with live metrics and low-stock list, and shared navigation.
- [x] Theme, shared components, and app shell (sections 5.3–5.5).
- [x] Role-aware navigation and route guards following the table in section 4. Buttons follow as each page is restyled.
- [x] Cashier overview: shows a checkout shortcut and low stock instead of the manager-only summary. Their shift is shown too.
- [x] Shifts: `CashierShift` with `workspace`, `cashier`, `opened_at`, `closed_at` (empty while open), `opening_float`, `expected_cash`, `counted_cash`, and `notes`. `variance` is calculated. Allow one open shift per cashier in a workspace.
  - `POST /api/reconciliation/shifts/open/`, `POST /api/reconciliation/shifts/close/`, `GET /api/reconciliation/shifts/current/`, and `GET /api/reconciliation/shifts/` (cashiers get only their own).
  - `expected_cash` = `opening_float` + the shift's paid cash sales; `variance` = `counted_cash` − `expected_cash`. It is shown only after closing, so cashiers enter what they really counted.
  - Checkout links the sale to the cashier's open shift. Checkout still works with no open shift.
- [x] Shift screen (`/dashboard/shifts`).
- [x] The redesigned overview (section 5.7).
- [x] A short static help page (`/help`).
- [x] Add each new page to the navigation as it is merged (section 5.2).

**Done when:** each role sees only pages it can use, and the full store workflow passes end to end.

---

## 7. Final Testing

Write backend tests with each feature. Before release, run this scenario by hand.

**Main scenario:**
1. An owner registers and adds a manager and a cashier.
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
- Done: Vitest replaced the non-working Jest script. Run the tests with `npm --prefix frontend test`; CI runs them too.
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
- `npm --prefix frontend run build` passes, and so does `npm --prefix frontend test`.
- `docker compose config --quiet` and `docker compose -f docker-compose.dev.yml config --quiet` pass.
- New store data is workspace-scoped, with a test proving another store cannot access it.
- `CHANGELOG.md` is updated, and the change is merged through a pull request with passing CI.
- The pull request says what is complete, how to test it, and any known limitations.
