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

## 2. Phase Overview

| Phase | Focus | Primary Outcome |
| :--- | :--- | :--- |
| **Phase 1** | Core Models, JWT Auth & Connected POS Terminal | Database-backed APIs, JWT login/refresh, and full TanStack Router + TanStack Query POS flows wired end-to-end |
| **Phase 2** | RBAC, Shift Management & Receipt Operations | Cashier vs. Manager permissions, cash drawer shift reconciliation, printable receipts & CSV export |
| **Phase 3** | Automated Frontend Tests, SCM Docs & Release Baseline | Full CI test coverage (backend + frontend), completed SRS/SAD/baseline manifest, Docker prod E2E check |

---

## 3. Phase 1: Core Persistence, JWT Auth & Connected POS Terminal

### Status Note
- Phase 1 backend models, serializers, and views (`accounts`, `inventory`, `sales`, `reconciliation`) have been drafted in `backend/apps/` and `backend/config/settings.py`.
- Remaining Phase 1 work (migrations, `seed_data`, API tests, and complete frontend implementation) will proceed once this plan is approved.

### 3.1 Backend (`backend/`)
1. **Accounts & Auth (`apps/accounts` + `djoser` + SimpleJWT):**
   - `UserProfile` model (`user` OneToOne → `AUTH_USER_MODEL`, `full_name`, `role` in `cashier | manager`).
   - `POST /api/auth/jwt/create/`: Djoser SimpleJWT login returning `access` & `refresh` tokens.
   - `POST /api/auth/jwt/refresh/`: Djoser SimpleJWT refresh endpoint.
   - `GET /api/auth/users/me/`: Djoser user endpoint using `CustomUserSerializer` with `full_name` and `role`.
2. **Inventory (`apps/inventory`):**
   - `Product` model (`sku`, `name`, `category`, `unit_price`, `stock`, `low_stock_threshold`, `is_active`, timestamps).
   - `GET /api/inventory/products/` (supports `?search=` on SKU, name, category) & `POST /api/inventory/products/`.
   - `GET/PATCH /api/inventory/products/<sku>/` for stock/price updates.
3. **Sales (`apps/sales`):**
   - `Sale` (`receipt_number`, `cashier`, `total`, `currency`, `payment_method`, `created_at`) and `SaleItem` (`sale`, `product`, `sku`, `product_name`, `quantity`, `unit_price`, `subtotal`).
   - `POST /api/sales/checkout/`: atomic checkout inside `transaction.atomic()` with `select_for_update()` row locking to prevent negative stock and partial updates.
   - `GET /api/sales/`: recent persisted sales receipts.
4. **Reconciliation (`apps/reconciliation`):**
   - `GET /api/reconciliation/summary/`: real-time SKU count, total units, inventory valuation, low-stock items, today's sales count, and today's revenue.
5. **Migrations, Seeding & Tests:**
   - Generate migrations (`makemigrations accounts inventory sales`) and apply (`migrate`).
   - Add idempotent `python manage.py seed_data` command to create initial demo users (`cashier1`, `manager1`) and sample retail catalog products directly in the database.
   - Expand `backend/tests/test_api.py` (`APITestCase`) to verify JWT auth, unauthorized rejection, product CRUD/search, atomic checkout + rollback on insufficient stock, sales listing, and reconciliation metrics.

### 3.2 Frontend (`frontend/`)
1. **Auth & API Client:**
   - `src/auth/`: persists `{ access, refresh, user }` in `localStorage` and provides `user`, `logout()`, and `isAuthenticated`.
   - `src/lib/api-client.ts`: Native `fetch` wrapper (`apiFetch<T>()`) targeting `VITE_API_BASE_URL || "/api"` with typed `ApiError`, Bearer token injection, and deduplicated `/auth/jwt/refresh/` on `401`.
2. **Feature Folders (`src/routes/<feature>/`):** each holds its route (`index.tsx`) plus the `-api.ts`, `-schema.ts`, `-type.ts`, `-queries.ts`, and `-components/` layers it needs.
   - `__root.tsx`: navigation shell, backend health pill, and auth guard protecting every route except `/login`.
   - `index.tsx` (`/`): Dashboard displaying live health status, today's revenue, sales count, inventory valuation, and low-stock alert list.
   - `login/` (`/login`): Username + PIN/password login form with error handling and demo account hints.
   - `products/` (`/products`): Searchable catalog, product create/edit form, category management, and archive/restore.
   - `inventory/` (`/inventory`): Stock levels, low-stock alerts, restock/receiving/correction actions, and movement history.
   - `checkout/` (`/checkout`): Interactive POS terminal with product search, cart controls with stock cap, payment method selector, live `ETB` total, and receipt card.
   - `reconciliation/` (`/reconciliation`): Daily reconciliation summary cards and persisted recent sales receipts table.
3. **Styling & Verification:**
   - Tailwind CSS v4 (`@tailwindcss/vite`) + `shadcn/ui` components (`Button`, `Card`, `Input`, `Badge`, `Table`).
   - Verify `npm --prefix frontend run build` (`vite build && tsc --noEmit`).
   - Verify live end-to-end HTTP flow between Vite (`:5173`) and Django (`:8000`) from login through checkout and stock update.

---

## 4. Phase 2: RBAC, Shift Management & Receipt Operations

### 4.1 Role-Based Access Control (RBAC)
- Backend DRF permission classes (`IsManager`, `IsCashierOrManager`):
  - `cashier`: allowed to view products, execute checkout, view sales receipts, view own shift.
  - `manager`: full inventory creation/price adjustment, reconciliation closure, and shift audit access.
- Frontend role-aware UI controls and route guards (hide/disable manager-only actions for cashiers with clear messaging).

### 4.2 Shift & Cash Drawer Management (`apps/reconciliation`)
- `CashierShift` model (`cashier`, `opened_at`, `closed_at`, `opening_float`, `expected_cash`, `counted_cash`, `variance`, `status` [`open | closed`], `notes`).
- Endpoints: `POST /api/reconciliation/shifts/open/`, `POST /api/reconciliation/shifts/close/`, `GET /api/reconciliation/shifts/current/`.
- UI workflow on `/reconciliation` to open/close shifts and record counted drawer cash vs. expected cash sales.

### 4.3 Receipts & Reporting
- Printable thermal-style receipt view (`window.print()` CSS `@media print` layout) after checkout and from sales history.
- `GET /api/reconciliation/export/` CSV export for daily sales and reconciliation logs.

---

## 5. Phase 3: Automated Testing, SCM Docs & Baseline Release (`EPOS-BL-001`)

### 5.1 Frontend & Full-Stack Testing
- Configure Vitest + React Testing Library (or Jest) for `frontend/tests/` covering auth state, cart total calculation, and mocked API route rendering.
- Enable `npm test` execution inside `.github/workflows/ci.yml` (`frontend` job).
- Run full containerized stack check (`docker compose -f docker-compose.dev.yml up --build` and `docker compose up --build` with Nginx + PostgreSQL + Docker secrets).

### 5.2 SCM Documentation & Release Manifest
- Populate `docs/requirements/SRS.md` (functional/non-functional requirements mapped to implemented modules).
- Populate `docs/design/SAD.md` (system architecture, ER diagram, API contract, deployment topology).
- Populate `releases/EPOS-BL-001/baseline_manifest.md` with Configuration Item (CI) register, versions, commit SHAs, and verification evidence.

---

## 6. Definition of Done (Per Phase)
- `python backend/manage.py makemigrations --check --dry-run` reports no missing migrations.
- `python backend/manage.py check` and `python backend/manage.py test tests --verbosity=2` pass 100%.
- `npm --prefix frontend run build` (`vite build && tsc --noEmit`) and frontend tests pass with 0 errors.
- `docker compose config --quiet` and `docker compose -f docker-compose.dev.yml config --quiet` validate cleanly.
- All changes are integrated via Pull Request into protected branches (`main` / `master` / `prod`).
