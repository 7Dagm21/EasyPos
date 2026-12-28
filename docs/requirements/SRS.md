# Software Requirements Specification (SRS) — EasyPOS

**Document ID:** `EPOS-SRS-001`  
**Version:** `1.0`  
**Baseline:** `EPOS-BL-001`  
**Course:** Software Configuration Management (SWEG5103) — Section B, Group 3  
**System:** EasyPOS — Centralized Retail Point-of-Sale and Inventory Management System

---

## 1. Purpose & Scope

EasyPOS is a web-based retail point-of-sale and inventory management system supporting multi-store (workspace) isolation, role-based access control, atomic stock checkout, printable receipts, cashier shift reconciliation, and sales reporting.

---

## 2. User Roles

| Role | Access Summary |
| :--- | :--- |
| **Owner** | Full store control: workspaces, team & roles, products, categories, inventory, checkout, receipts, CSV export, shifts, reports, and settings. |
| **Manager** | Store operations: products, categories, inventory, checkout, receipts, CSV export, shifts, and reports. |
| **Cashier** | Front-line sales: browse products, run checkout, view/print receipts, and open/close their own cash shift. Blocked from manager/owner actions in UI and API. |

---

## 3. Functional Requirements

### 3.1 Module 1 — Authentication & Accounts (`accounts`)
- **FR-1.1:** Users can register, sign in (JWT via SimpleJWT), sign out, and reset forgotten passwords.
- **FR-1.2:** Users can manage their profile (including profile photo via Cloudinary), email, phone number, password, and login/OTP security options.
- **FR-1.3:** Owners can create and manage workspaces (stores), invite/edit/deactivate/remove team members, and assign roles (`Owner`, `Manager`, `Cashier`).
- **FR-1.4:** Sign-in endpoints enforce rate limiting (throttling) to reduce brute-force attempts.

### 3.2 Module 2 — Product Catalog & Inventory (`inventory`)
- **FR-2.1:** Owners and managers can create, edit, view, and archive products and categories.
- **FR-2.2:** Each workspace maintains isolated categories, products, and unique barcodes.
- **FR-2.3:** Products support optional descriptions and images uploaded via `uploads` (Cloudinary).
- **FR-2.4:** Owners and managers can receive/adjust stock and inspect full stock movement history.
- **FR-2.5:** Cashiers can view product availability but cannot modify catalog or inventory records.

### 3.3 Module 3 — Point of Sale & Checkout (`sales`)
- **FR-3.1:** Cashiers, managers, and owners can build a cart via product grid, search, or barcode entry, with an optional customer name.
- **FR-3.2:** Checkout runs atomically inside a database transaction (`transaction.atomic()` with `select_for_update()`).
- **FR-3.3:** Overselling is rejected; stock can never become negative, and failed checkouts record no sale or stock movement.
- **FR-3.4:** Completed sales link to the cashier's open shift when one exists (checkout still succeeds with no open shift).

### 3.4 Module 4 — Receipts & Reports (`sales`, `reconciliation`)
- **FR-4.1:** Users can search and filter past sales (`GET /api/sales/`) by receipt number, customer, cashier, and date range, with pagination.
- **FR-4.2:** Users can open a single receipt by receipt number (`GET /api/sales/<receipt_number>/`, `/dashboard/receipts/<receipt_number>`).
- **FR-4.3:** Receipts are printable via `window.print()` with `@media print` styling for thermal roll or ordinary paper.
- **FR-4.4:** Owners and managers can export matching receipts as CSV (`GET /api/sales/export/`).
- **FR-4.5:** Owners and managers can view sales reports (`GET /api/reconciliation/reports/sales/?date_from=&date_to=`) showing total revenue, transaction count, average sale, daily totals, and best-selling products (up to 1 year).

### 3.5 Module 5 — Dashboard, Shifts & Help (`reconciliation`, `frontend`)
- **FR-5.1:** Role-aware navigation and route guards ensure each role sees only pages it is permitted to access.
- **FR-5.2:** The overview dashboard displays live sales metrics, charts, low-stock items, recent sales, and shift status.
- **FR-5.3:** Cashiers can open a shift with an opening float and close it with counted cash (`POST /api/reconciliation/shifts/open/`, `close/`).
- **FR-5.4:** Expected cash equals `opening_float` plus paid cash sales during the shift; variance (`counted_cash - expected_cash`) is shown only after closing.
- **FR-5.5:** One open shift is allowed per cashier per workspace; cashiers view only their own shift history.
- **FR-5.6:** A static Help page (`/help`, signed-in, linked in the footer) provides step-by-step guidance for common tasks. Signed-out public routes are `/login`, `/register`, `/forgot-password`, and `/reset-password`.

---

## 4. Non-Functional Requirements

- **NFR-1 Security & Isolation:** All store data is strictly scoped to its `workspace`. Cross-workspace access is forbidden and tested. JWT authentication protects API routes.
- **NFR-2 Data Integrity:** Atomic transactions with row-level locking prevent race conditions and negative stock during concurrent checkouts.
- **NFR-3 Timezone Consistency:** Store timezone is configured to `Africa/Addis_Ababa` so daily totals, receipts, and reports align on local midnight.
- **NFR-4 Maintainability:** Flat repository layout (`backend/`, `frontend/`, `nginx/`), DRF ViewSets/serializers/permissions on backend, feature-sliced TanStack Router/Query layers on frontend.
- **NFR-5 Portability & Deployment:** Containerized via Docker and Docker Compose (dev & prod) with Docker Secrets (`/run/secrets/*` via `*_FILE`) in production.
- **NFR-6 Quality & CI:** Automated GitHub Actions CI runs backend checks/tests, frontend build/typecheck, Vitest tests, and Compose config validation on PRs to protected branches.
