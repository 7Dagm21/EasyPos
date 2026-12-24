# EasyPOS — Authentication, Accounts, Workspaces & RBAC Documentation

## 1. Overall Architecture
The Authentication and Accounts module (`backend/apps/accounts/` and `frontend/src/`) is built on Django REST Framework, Djoser, SimpleJWT (with `token_blacklist`), React, TanStack Router, and TanStack Query.

## 2. Authentication, Registration & OTP Verification Flow
1. **Registration (`POST /api/auth/register/`, `/register`):** Creates an account with `is_email_verified=False`, hashes the password via Django's `create_user()`, generates a 6-digit OTP (`secrets.randbelow`), stores it hashed (`make_password`), and sends it via Django `send_mail`. No JWT tokens are issued.
2. **OTP Verification (`POST /api/auth/verify-otp/`, `/verify-otp`):** Validates the 6-digit code against `EmailOTP` (5-minute expiry, max 5 failed attempts, single-use invalidation). On success, marks `is_email_verified=True` and auto-creates a default `Workspace` + `owner` `WorkspaceMembership`.
3. **Resend OTP (`POST /api/auth/resend-otp/`):** Enforces a 60-second cooldown (`429` if exceeded) and invalidates prior unused OTPs.
4. **JWT Login (`POST /api/auth/jwt/create/`, `/login`):** `VerifiedTokenObtainPairView` blocks unverified accounts (`401 email_not_verified`) and issues 8-hour `access` + 7-day `refresh` JWTs.

## 3. Workspace, Data Isolation & RBAC
- **`Workspace` & `WorkspaceMembership`:** Each user belongs to a private workspace with a role (`owner`, `manager`, or `cashier`).
- **Data Isolation:** `Product`, `Category`, and `StockMovement` (`inventory`), `Sale` (`sales`), and `reconciliation` queries are scoped on the server using `get_user_workspace(request.user)`. Product SKUs and barcodes, and category names, are unique per workspace.
- **RBAC Matrix:**
  - **Owner:** Full workspace settings, member management (`manager`/`cashier`), inventory, sales, reconciliation.
  - **Manager:** Inventory (`GET`/`POST`/`PATCH`), sales, reconciliation, and adding/managing `cashier` members. Cannot edit workspace settings or assign `owner`/`manager`.
  - **Cashier:** `GET` inventory and `Sales`/`Checkout` only (`403` on inventory writes, reconciliation, workspace edits, and member management).

## 4. Profile, Password Management & Logout
- **Profile (`GET / PATCH /api/auth/profile/`, `/profile`):** Updates `full_name` and `email` only (`role` and `workspace` are read-only). Changing `email` resets `is_email_verified=False` and sends a new OTP.
- **Password Management:**
  - `POST /api/auth/change-password/`: Verifies current password and validates new password strength.
  - `POST /api/auth/forgot-password/` (`/forgot-password`): Sends time-limited `default_token_generator` reset link with identical `200` response for registered and unregistered emails.
  - `POST /api/auth/reset-password/` (`/reset-password`): Validates `uid` + `token`, updates password, and prevents token reuse.
- **Logout (`POST /api/auth/logout/`):** Validates ownership and blacklists the `refresh` token via `rest_framework_simplejwt.token_blacklist`; frontend clears `localStorage` and TanStack Query caches and redirects to `/login` with `replace: true`.

## 5. Environment Configuration & Local Testing
- **Email:** Defaults to `django.core.mail.backends.console.EmailBackend` (OTPs and reset links print in `runserver` output). Configure `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, and `DEFAULT_FROM_EMAIL` for SMTP.
- **OTP on screen:** `docker-compose.dev.yml` sets `OTP_SHOW_IN_RESPONSE=True`, so register and resend responses include `dev_otp` and `/verify-otp` displays it. It is off by default and ignored unless `DJANGO_DEBUG=True` and the console email backend are both active.
- **Backend Tests:** `python manage.py test tests.test_api -v 2` (18/18 tests).
- **Frontend Build:** `cd frontend && npm run build` (`vite build && tsc --noEmit`).

## 6. Known Limitations
- Stateless JWT `access` tokens remain valid until expiration (8 hours) after logout; only `refresh` tokens are blacklisted.
- `frontend/package.json` `"test": "jest"` is not configured with `ts-jest`/`babel-jest` for `.tsx` execution.
