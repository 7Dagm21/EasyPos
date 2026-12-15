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
│   ├── accounts/        # UserProfile (cashier/manager roles), CustomUserSerializer for Djoser, seed_data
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
- **Service helpers for multi-step logic:** Extract reusable domain operations (e.g., receipt generation, shift variance calculation, atomic stock reservation) into focused functions or service modules rather than duplicating logic across views.

---

## 2. Database, Concurrency & Transaction Integrity
1. **Atomic Checkout (`apps/sales`):**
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
1. **Djoser + SimpleJWT + DRF Defaults (`config/settings.py`):**
   - `DEFAULT_AUTHENTICATION_CLASSES` uses `JWTAuthentication` first, followed by `SessionAuthentication` (for `/admin/` and browsable docs).
   - `DEFAULT_PERMISSION_CLASSES` defaults to `IsAuthenticated`—every business endpoint is protected by default.
   - Explicitly decorate custom public endpoints (`/api/health/`, `/api/schema/`, `/api/docs/`) with `@permission_classes([AllowAny])`. Djoser exposes `/api/auth/jwt/create/`, `/api/auth/jwt/refresh/`, `/api/auth/jwt/verify/`, and `/api/auth/users/me/`.
2. **Djoser Serializer & POS Permissions (`DJOSER`):**
   - Set `"TOKEN_MODEL": None` when using stateless SimpleJWT tokens.
   - Configure `"SERIALIZERS": {"user": "apps.accounts.serializers.CustomUserSerializer", "current_user": "apps.accounts.serializers.CustomUserSerializer"}` so `/api/auth/users/me/` returns `full_name` and `role`.
   - Restrict `user_create`, `user_delete`, and `user_list` in `DJOSER["PERMISSIONS"]` to `IsAdminUser` so unauthenticated self-registration is disabled.
   - When adding role-restricted endpoints (Phase 2+), implement explicit DRF `BasePermission` classes (`IsManager`, `IsCashierOrManager`) checking `request.user.profile.role` (and `is_superuser`).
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
  - Failure cases (bad PIN, empty cart, insufficient stock) roll back atomically without mutating DB state.
- **Verification Commands:**
  ```bash
  backend/.venv/bin/python backend/manage.py check
  backend/.venv/bin/python backend/manage.py makemigrations --check --dry-run
  backend/.venv/bin/python backend/manage.py test tests --verbosity=2
  (cd backend && .venv/bin/pytest -v)
  ```
