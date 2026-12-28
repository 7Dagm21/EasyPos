# Software Architecture Document (SAD) — EasyPOS

**Document ID:** `EPOS-SAD-001`  
**Version:** `1.0`  
**Baseline:** `EPOS-BL-001`  
**Course:** Software Configuration Management (SWEG5103) — Section B, Group 3

---

## 1. High-Level Architecture

EasyPOS uses a three-tier web architecture with a flat repository layout (`backend/`, `frontend/`, `nginx/`).

```text
Browser ──► Nginx (:80) / Vite Dev (:5173)
              ├── /api/*    ──► Django 5.1 + DRF + Gunicorn (:8000) ──► PostgreSQL (:5432)
              ├── /admin/*  ──► Django Admin + WhiteNoise
              └── /*        ──► React 18 + TanStack Router SPA
```

- **Backend:** Django 5.1, Django REST Framework, SimpleJWT, WhiteNoise, Gunicorn, Cloudinary (`uploads` app).
- **Frontend:** React 18, TypeScript, Vite 6, TanStack Router (file-based), TanStack Query (native `fetch`), Tailwind CSS v4, shadcn/ui.
- **Database:** PostgreSQL in Docker/production; SQLite supported for lightweight local/CI runs.
- **Reverse Proxy:** Nginx routes `/` to the SPA and `/api/`, `/admin/`, `/static/` to Django.

---

## 2. Backend Module Structure

Located under `backend/apps/`:

| App | Responsibility |
| :--- | :--- |
| `accounts` | Users, `UserProfile`, `EmailOTP`, `Workspace`, `WorkspaceMembership`, roles, JWT auth, sign-in throttling, profile photo. |
| `inventory` | Workspace-scoped `Category`, `Product`, `ProductImage`, `StockMovement`, stock adjustments and history. |
| `sales` | `Sale`, `SaleItem`, atomic checkout (`transaction.atomic()` + `select_for_update()`), receipt lookup, search/filtering, CSV export. |
| `reconciliation` | `CashierShift` (open/close/current/list), expected cash & variance calculation, daily totals, sales reports. |
| `uploads` | Single image upload endpoint backed by Cloudinary for product images and profile photos. |

Design rules: one `views.py` per app using DRF ViewSets/`@action`/routers; access control in permission classes; validation in serializers; domain logic in models/managers.

---

## 3. Core Data Model (ER Overview)

```mermaid
erDiagram
    User ||--|| UserProfile : has
    User ||--o{ WorkspaceMembership : belongs_to
    Workspace ||--o{ WorkspaceMembership : has
    Workspace ||--o{ Category : owns
    Workspace ||--o{ Product : owns
    Category ||--o{ Product : classifies
    Product ||--o{ ProductImage : has
    Product ||--o{ StockMovement : tracks
    Workspace ||--o{ Sale : records
    Workspace ||--o{ CashierShift : tracks
    CashierShift ||--o{ Sale : links
    Sale ||--o{ SaleItem : contains
    Product ||--o{ SaleItem : sold_in
```

---

## 4. Key API Contract Summary

| Area | Endpoint | Notes |
| :--- | :--- | :--- |
| Health & Docs | `/api/health/`, `/api/schema/`, `/api/docs/` | Service health check (`AllowAny`), OpenAPI schema, Swagger UI. |
| Auth & Accounts | `/api/auth/*` | `jwt/create/`, `jwt/refresh/`, register, password reset, OTP, profile, `workspaces/`, `workspace/members/`. |
| Inventory | `/api/inventory/*` | `categories/`, `products/`, `stock-movements/`, `alerts/`, archive and stock adjustments. |
| Sales & Receipts | `GET /api/sales/` | Paginated (20/page) & filtered (`search`, `date_from`, `date_to`). |
| Sales & Receipts | `POST /api/sales/checkout/` | Atomic checkout; rejects overselling; links open shift if present. |
| Sales & Receipts | `GET /api/sales/<receipt_number>/` | Single receipt detail. |
| Sales & Receipts | `GET /api/sales/export/` | CSV export matching search/date filters (Owner/Manager). |
| Reconciliation | `GET /api/reconciliation/summary/` | Today's sales and stock value (Owner/Manager). |
| Reconciliation | `GET /api/reconciliation/daily/` | Sales per day & payment method (last 14 days). |
| Reconciliation | `GET /api/reconciliation/reports/sales/` | Revenue, count, average sale, daily totals, best sellers (`date_from`, `date_to`). |
| Shifts | `/api/reconciliation/shifts/{open,close,current}/`, `GET /api/reconciliation/shifts/` | One open shift per cashier per workspace; variance shown after closing. |
| Uploads | `POST /api/uploads/` | Authenticated Cloudinary image upload (2 MB limit). |

---

## 5. Frontend Architecture

Located under `frontend/src/`:
- **Routes:** `routes/` uses TanStack Router file-based routing. Non-route helpers are prefixed with `-`.
- **Feature Layers:** Each feature separates `-api.ts`, `-schema.ts`, `-type.ts`, `-queries.ts`, and `-components/`. Calls flow `component → -queries → -api → lib/api-client`.
- **Access Control:** Routes require authentication by default. Public paths are listed in `routes/__root.tsx` (`PUBLIC_PATHS`). Sidebar/route permissions live in `routes/-layout/navigation.ts`.
- **Build Order:** `vite build && tsc --noEmit` ensures gitignored `routeTree.gen.ts` is generated before TypeScript checks.

---

## 6. Deployment Topology

- **Development (`docker-compose.dev.yml`):** PostgreSQL, Django `runserver`, Vite HMR dev server.
- **Production (`docker-compose.yml`):** PostgreSQL, Gunicorn backend, frontend static Nginx container, gateway Nginx container.
- **Secrets Management:** Production uses Docker Secrets (`/run/secrets/*`) loaded via `*_FILE` environment variables and `get_env_or_secret()` in `backend/config/settings.py`.
- **CI/CD (`.github/workflows/`):**
  - `ci.yml`: backend checks/migrations/tests, frontend build/Vitest, Docker Compose config validation.
  - `branch-policy.yml`: fork-safe PR policy enforcement protecting `main`, `master`, and `prod`.
  - `deploy.yml`: deployment workflow.
