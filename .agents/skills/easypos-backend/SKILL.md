---
name: easypos-backend
description: Comprehensive architecture and engineering guide for the EasyPOS Django 5.1, DRF, SimpleJWT, and Pipenv backend under backend/. Use whenever designing or modifying models, migrations, serializers, views, permissions, transactions, settings, or backend tests.
---

# EasyPOS Backend Architecture & Engineering Skill

## 1. Directory & Module Architecture
```text
backend/
├── config/
│   ├── settings.py      # Env/Docker-secret loading, DRF, SimpleJWT, CORS/CSRF, WhiteNoise, logging
│   ├── urls.py          # /admin/, /api/health/, /api/schema/, /api/docs/, and app URL includes
│   ├── wsgi.py          # Production Gunicorn WSGI entrypoint
│   └── asgi.py          # ASGI entrypoint
├── apps/
│   ├── accounts/        # Sign-up, sign-in, email codes, stores, members and roles, seed_data
│   ├── inventory/       # Product catalog, stock thresholds, SKU lookup & updates
│   ├── sales/           # Sale & SaleItem models, atomic checkout, receipt queries
│   └── reconciliation/  # Daily revenue/valuation metrics, low-stock alerts, shift reconciliation
├── tests/               # APITestCase & pytest-django integration suites
├── manage.py
├── Pipfile / Pipfile.lock
├── pyproject.toml       # pytest-django configuration (DJANGO_SETTINGS_MODULE = config.settings)
└── requirements.txt     # Exported pinned dependencies for CI
```

### Architectural Boundaries
- **App isolation:** Keep domain models, serializers, admin classes, URLs, and migrations inside each app (`backend/apps/<domain>/`). Never recreate `backend/database/` or store business logic in standalone JSON files.
- **Thin views, strict serializers:** Validate all request payloads with DRF `Serializer` / `ModelSerializer` (`is_valid(raise_exception=True)`). Never trust raw `request.data` without field/type validation.
- **Managers for multi-step logic:** Put operations that touch several rows in a model manager, not in a view or a `services.py`. Stock changes only through `StockMovement.objects.adjust()` and `record_sale()`, which also record the movement.

---

## 2. Database, Concurrency & Transaction Integrity
1. **Atomic Checkout (`apps/sales`):**
   - Open and close shifts only through `CashierShift.objects`. Checkout and closing both lock the shift, so no sale is missed.
   - Sell only through `Sale.objects.checkout()`. Lock rows in `pk` order, so two checkouts can't deadlock.
   - Wrap multi-row inventory checks and stock decrements inside `with transaction.atomic():`.
   - Lock target rows with `Product.objects.select_for_update().filter(sku__in=..., is_active=True)` before checking `product.stock < requested_qty`.
   - Aggregate duplicate SKUs in a single cart before checking stock so combined quantities cannot exceed available stock.
   - Return HTTP `400 Bad Request` with `{"detail": "..."}` on missing SKUs or insufficient stock so the transaction rolls back cleanly with zero partial decrements.
2. **Numeric Precision & JSON Serialization:**
   - Store prices and totals using `models.DecimalField` (`max_digits=10/12`, `decimal_places=2`), never binary floats.
   - On DRF serializers, set `coerce_to_string=False` and `min_value=Decimal("0.01")` on positive monetary fields so JSON responses emit numeric values consistently for TypeScript consumers.
3. **Migrations Hygiene:**
   - Every model change requires an app migration (`python manage.py makemigrations <app>`).
   - Always verify zero ungenerated schema changes before committing (`python manage.py makemigrations --check --dry-run`).

---

## 3. Authentication, Permissions & Security
1. **SimpleJWT + DRF Defaults (`config/settings.py`):**
   - `DEFAULT_AUTHENTICATION_CLASSES` uses `JWTAuthentication` first, followed by `SessionAuthentication` (for `/admin/` and browsable docs).
   - `DEFAULT_PERMISSION_CLASSES` defaults to `IsAuthenticated`, so every endpoint is protected by default. Public endpoints set `AllowAny` explicitly.
   - Access tokens last 30 minutes. `CHECK_REVOKE_TOKEN` rejects every token issued before a password change.
   - Endpoints that check a password or code, or send email, need a class from `apps/accounts/throttles.py`.
2. **ViewSets, Roles & Permissions:**
   - Use one `views.py` per app with ViewSets, `@action`, and a router. Keep logic in models, managers, and serializers; no `services.py`.
   - The role is stored only in `WorkspaceMembership.role`. Get it with `WorkspaceMembership.objects.for_user(user)`; it is `None` for someone without a store.
   - Check roles with the permission classes and helpers in `apps/accounts/permissions.py`, and scope querysets with `get_user_workspace(request.user)`.
   - Raise an `OTPError` for a wrong code only after the transaction commits, or the attempt count is rolled back.
3. **Environment, Secrets & Reverse Proxy:**
   - Load configuration from `backend/.env` locally via `load_dotenv(BASE_DIR / ".env")` and support Docker Secrets via `get_env_or_secret("<NAME>")` (`<NAME>_FILE` → `/run/secrets/...`).
   - Support SQLite by default when `DATABASE_ENGINE` is unset (for fast local tests/CI) and PostgreSQL when `DATABASE_ENGINE=django.db.backends.postgresql`.
   - Keep `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `SECURE_PROXY_SSL_HEADER`, and `USE_X_FORWARDED_HOST` configured for both Vite (`:5173`) and Nginx (`:80`).

---

## 4. Dependency Management & Testing
- Keep `backend/Pipfile`, `backend/Pipfile.lock`, and `backend/requirements.txt` synchronized whenever adding or upgrading Python packages (`pipenv lock`).
- Write integration tests with `rest_framework.test.APITestCase` in `backend/tests/` verifying:
  - Unauthenticated requests receive `401 Unauthorized`.
  - Valid payloads return expected status codes (`200`/`201`) and JSON shapes.
  - Failure cases (bad password, empty cart, insufficient stock) roll back atomically without mutating DB state.
- **Verification Commands:**
  ```bash
  backend/.venv/bin/python backend/manage.py check
  backend/.venv/bin/python backend/manage.py makemigrations --check --dry-run
  backend/.venv/bin/python backend/manage.py test tests --verbosity=2
  (cd backend && .venv/bin/pytest -v)
  ```
