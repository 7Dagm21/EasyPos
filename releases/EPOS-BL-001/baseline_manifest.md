# Release Baseline Manifest — `EPOS-BL-001`

**Baseline ID:** `EPOS-BL-001`  
**Release Date:** `2026-12-27`  
**Base Integration Commit (`main`):** `e11ea44` (Merge PR #15: `johngech/uploads`)  
**Course:** Software Configuration Management (SWEG5103) — Section B, Group 3  
**Repository:** `https://github.com/7Dagm21/EasyPos`

---

## 1. Configuration Item (CI) Register

| CI ID | Configuration Item | Path / Location | Version / Commit |
| :--- | :--- | :--- | :--- |
| `CI-DOC-01` | Software Requirements Specification | `docs/requirements/SRS.md` | `v1.0` (`EPOS-SRS-001`) |
| `CI-DOC-02` | Software Architecture Document | `docs/design/SAD.md` | `v1.0` (`EPOS-SAD-001`) |
| `CI-DOC-03` | Implementation Plan | `implementation-plan.md` | `e11ea44` |
| `CI-DOC-04` | Agent & Engineering Guide | `AGENTS.md` | `e11ea44` |
| `CI-DOC-05` | Release Baseline Manifest | `releases/EPOS-BL-001/baseline_manifest.md` | `v1.0` (`EPOS-BL-001`) |
| `CI-BE-01` | Accounts & Auth App | `backend/apps/accounts/` | `e11ea44` |
| `CI-BE-02` | Inventory & Catalog App | `backend/apps/inventory/` | `e11ea44` |
| `CI-BE-03` | Sales & Receipts App | `backend/apps/sales/` | `e11ea44` |
| `CI-BE-04` | Reconciliation & Shifts App | `backend/apps/reconciliation/` | `e11ea44` |
| `CI-BE-05` | Uploads App (Cloudinary) | `backend/apps/uploads/` | `e11ea44` |
| `CI-BE-06` | Backend Configuration & Settings | `backend/config/` | `e11ea44` |
| `CI-FE-01` | React + Vite + TanStack Router SPA | `frontend/src/` | `e11ea44` |
| `CI-FE-02` | Frontend Vitest Suite | `frontend/tests/` | `e11ea44` |
| `CI-INF-01` | Development Docker Compose | `docker-compose.dev.yml` | `e11ea44` |
| `CI-INF-02` | Production Docker Compose | `docker-compose.yml` | `e11ea44` |
| `CI-INF-03` | Nginx Reverse Proxy Config | `nginx/nginx.conf` | `e11ea44` |
| `CI-CI-01` | GitHub Actions Workflows | `.github/workflows/` (`ci.yml`, `branch-policy.yml`, `deploy.yml`) | `e11ea44` |

---

## 2. Included Feature Pull Requests on `main`

| PR | Branch / Summary | Merge Commit |
| :---: | :--- | :--- |
| #9 | `johngech/products-and-inventory` — products, categories, inventory, charts | `bc08236` |
| #10 | `johngech/checkout` — rebuilt point of sale with barcode entry and customer names | `24e0995` |
| #11 | `johngech/receipts` — receipt search, details, printing, CSV export, store timezone | `1bcc5ce` |
| #12 | `johngech/shifts` — open/close cash shifts and variance comparison | `10c7525` |
| #13 | `johngech/reports` — sales report and recent sales | `eb210a0` |
| #14 | `johngech/help-and-tests` — help page, Vitest tests, real email, overview chart | `ef1551b` |
| #15 | `johngech/uploads` — product images and profile photos on Cloudinary | `e11ea44` |

---

## 3. Verification Checklist

- [x] `backend\.venv\Scripts\python.exe backend\manage.py check` (0 issues, exit 0, 2026-12-27)
- [x] `backend\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run` (No changes detected, exit 0, 2026-12-27)
- [x] `backend\.venv\Scripts\python.exe backend\manage.py test tests --verbosity=2` (140 tests run: 138 passed, 2 PostgreSQL-only `select_for_update` concurrency tests skipped on SQLite, exit 0, 2026-12-27)
- [x] `npm --prefix frontend run build` (`vite build && tsc --noEmit`, exit 0, 2026-12-27)
- [x] `npm --prefix frontend test` (`vitest run`: 5 test files, 43 tests passed, exit 0, 2026-12-27)
- [x] `docker compose config --quiet` (exit 0, 2026-12-27)
- [x] `docker compose -f docker-compose.dev.yml config --quiet` (exit 0, 2026-12-27)
- [ ] End-to-end manual scenario on the production Compose stack *(to be confirmed in the browser once Docker Desktop finishes starting)*
