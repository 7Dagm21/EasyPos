# Changelog

All notable changes to the **EasyPOS** project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and release versions follow [Semantic Versioning 2.0.0](https://semver.org/).

## [Unreleased]

### Security
- Changing or resetting a password signs out every other device. Removing a member ends their sessions.
- Sign-in, codes, and password reset emails are limited to slow down guessing and unwanted email.
- Access tokens last 30 minutes instead of 8 hours.
- Changing your email needs your password. Members' passwords follow the same rules as everyone else's, instead of a 4-character minimum.

### Added
- SCM release documentation for `EPOS-BL-001`: `docs/requirements/SRS.md` (`EPOS-SRS-001`), `docs/design/SAD.md` (`EPOS-SAD-001`), and `releases/EPOS-BL-001/baseline_manifest.md`.
- A homepage (`/`) with close-ups of the app that shows what EasyPOS does, how to start, and the newest products. It ends with a footer of links, which every page now shares.
- An about page (`/about`), open to everyone.
- A newsletter box in the footer (`POST /api/auth/newsletter/`). Addresses are saved and listed in Django admin; no newsletter is sent yet.
- The EasyPOS logo, in the top bar. The same top bar is on every page, including the sign-in pages.
- A public product catalog. Anyone can open the products page (`/products`) without signing in, see every store's products on sale, search them, filter them by category and date added, and sort them by date, latest change, price, or name. Search in the top bar opens the search box from any page. Each product has a page (`/products/<id>`) with a slideshow of its pictures, its description, price, and availability, and the store that sells it with its contact details. Owners add those (phone, email, address) in the store's settings. The store's team can go from there to its checkout with the product in the cart; EasyPOS switches to that store if another one is open. The API (`GET /api/inventory/catalog/`) leaves out stock numbers, SKUs, and barcodes.
- Pictures, stored on Cloudinary. Products have a cover and up to four more, shown in the lists, at the point of sale, and on the product's page. People can add a profile photo. Pictures can be up to 2 MB. They are cropped to a square and previewed when chosen, and uploaded when the form is saved. Every picture goes through one endpoint, `POST /api/uploads/`, into `media/images/products/` or `media/images/profiles/`. Cloudinary's details of each (asset ID, public ID, version, format, size) are kept in `UploadedImage`. Replaced pictures are deleted.
- A chart of sales per day across all your stores on the settings overview.
- Production can send real email: set `EMAIL_HOST_USER` and the `email_host_password` secret. Emails are printed until then.
- A help page (`/help`), linked in the footer, with the steps for common tasks. Owners and managers also see how to manage products, stock, reports, and the team.
- Frontend tests with Vitest (`npm test`), run in CI. They replace the Jest setup, which could not run.
- Reports (`/dashboard/reports`), for owners and managers: total sales, transactions, average sale, sales per day, payment methods, and best sellers for up to a year, with a CSV export of the same days (`GET /api/reconciliation/reports/sales/`).
- The overview lists the five latest sales, for everyone in the store.
- Shifts (`/dashboard/shifts`): enter the cash you start with, and count it again when you finish to see whether any is missing or extra. The page explains how it works. Sales belong to the cashier's open shift; selling still works without one. Cashiers see their own shifts, owners and managers see everyone's. The overview and point of sale show whether a shift is open.
- Receipts (`/dashboard/receipts`): everyone in the store can search past sales by receipt number, customer, or cashier, filter them by date, open one (`GET /api/sales/<receipt_number>/`), and print it, also right after a sale. Prints fit an 80mm roll or ordinary paper.
- Export receipts to a CSV file (`GET /api/sales/export/`), for owners and managers. It has every receipt that matches the search and dates.
- Checkout: scan a barcode, or type it or a SKU and press Enter, to add a product; filter by category; and add an optional customer name, shown on the receipt.
- Charts, using shadcn's chart component and Recharts. Inventory: units in and out each day (`GET /api/inventory/stock-movements/daily/`, with `?sku=` for one product) and stock value by category. Overview: daily sales, stock in and out, and point of sale takings by payment method (`GET /api/reconciliation/daily/`). Products: best sellers (`GET /api/inventory/stock-movements/best-sellers/`) and products by category. They cover the last 14 days and are for owners and managers.
- A page for each product (`/dashboard/products/<id>`) with its details, stock, and a chart of its stock in and out. Everyone in the store can open it.
- Products have an optional description.
- Search the stock history by product, SKU, or receipt number.
- Sign in with your email. The sign-in, sign-up, and password pages show the logo.
- Optional sign-in codes sent by text message, off by default. They need a phone number, added in Profile, and an SMS gateway (`SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN`).
- Signing out asks for confirmation.
- Owners and managers can create more stores, switch between them, and add members to each. The Workspaces page lists your stores, and each has a page with its details and members.
- An Overview tab in the settings (`/settings/overview`) with workspaces, members, active members, and sales across all the stores you own or manage.
- Members are added on their own page (`/settings/team/new`).
- Owners and managers can edit the name, email, and phone number of the people they manage.
- A page to create a store, for people who don't belong to one.
- Account settings, opened from the profile menu, with their own tabs: Profile, Security, Workspaces, and Team. They replace `/profile` and `/workspace`. Removing a member asks for confirmation.
- Local Docker development shows emailed and texted codes on the page (`OTP_SHOW_IN_RESPONSE`, off by default).
- Initial repository directory scaffolding (`/docs`, `/backend`, `/frontend`, `/deploy`, `/releases`) and `.github/workflows/ci.yml` directory checks.
- Dependency manifests for backend (`backend/requirements.txt`) and frontend (`frontend/package.json`).
- Repository configuration templates: `.gitignore`, `backend/.env.example`, `frontend/.env.example`, and `.github/ISSUE_TEMPLATE/change_request.md`.
- Project overview and setup documentation in `README.md`.

### Fixed
- Links in production emails open `FRONTEND_BASE_URL` instead of `localhost:5173`.
- Editing a product while it is being sold no longer restores the units just sold.
- A cashier or manager who verified a changed email no longer becomes the owner of a new, empty store.
- A new email replaces the old one only after its code is confirmed, so a typo no longer blocks signing in.
- Losing the connection while the session renews no longer signs you out. Signing out also reaches other open tabs.
- Changing your email can be confirmed from the Profile page. The old link sent signed-in users back to the overview, which left them unable to sign in later.
- Stock adjustments, stock history, and low-stock alerts are limited to the user's own store; previously they could read and change other stores' data.
- Cashiers can no longer adjust stock or rename and delete categories.
- Adding a product with an SKU that already exists returns a clear error instead of a server error.
- Row action menus opened off-screen because `Button` did not forward refs under React 18.
- Login rejects redirect targets that start with `//`.
- Email verification no longer fails with a server error on PostgreSQL.
- Upgrading a database created before workspaces no longer crashes `seed_data` on a duplicate barcode: existing products, sales, and staff move into one shared workspace, and accounts that predate email verification stay able to sign in.

### Changed
- The homepage, about, and sign-in pages bring their content in as you reach it. People who ask their device for less motion see it at once.
- One look for the whole app, taken from the homepage: a soft blue and green light behind the top of each page, rounder cards with a light shadow, larger titles, and the logo's navy and green for icons and the open page in the sidebar. Buttons and fields are slightly taller.
- Get Started replaces the Sign in and Create account buttons. It opens the sign-in page, which links to creating an account.
- The app's colors are now the logo's navy and green instead of teal.
- Signing in and creating an account open the dashboard instead of the home page.
- Buttons show a spinner next to their text while they save, send, or export.
- Days start at midnight in Addis Ababa instead of 03:00 (`TIME_ZONE`), in sales totals, charts, and date filters.
- `GET /api/sales/` returns pages of 20 (`count`, `results`) instead of the latest 50 in `sales`, and accepts `search`, `date_from`, and `date_to`.
- Reports replaces the Daily sales page (`/dashboard/reconciliation`). The stock value is on Inventory.
- Point of sale has the new design and works on phones, with products in pages of 10. The cart follows price and stock changes while it is open, and marks products that have run out.
- Products and Inventory have the new design and work on phones. Cashiers see them without edit buttons. Products are added and edited on their own pages instead of in a dialog, and archived ones have their own page in the sidebar, as do categories, for owners and managers. Archiving a product and deleting a category ask for confirmation, and form errors appear beside their field.
- Inventory lists what needs restocking first. One "Update stock" form records deliveries, added units, lost or damaged units, and counts. It replaces the "+5" button and the "Attention Needed" list.
- `GET /api/inventory/stock-movements/` returns pages of 20 (`count`, `results`) instead of every movement. Stock corrections need a reason.
- `apps/inventory/services.py` is removed. Stock logic is in the model managers, and all inventory endpoints are ViewSets.
- Signing up no longer needs a code from an email: the new owner is signed in right away. `verify-otp/` and `resend-otp/` are removed.
- Pages for running the store moved under `/dashboard` (`/dashboard/checkout`, `/dashboard/reconciliation`, `/dashboard/products`, `/dashboard/inventory`), opened from a Dashboard tab in the top bar. The overview is now `/dashboard`. The home page only shows the store's products, with search and categories.
- Team settings: search, role filters, and pages of 10, a page for each member (`/settings/team/<id>`), and an owner-only Roles tab (`/settings/roles`) describing what each role can do. Every member can now read the store details; only the owner edits them. `/api/auth/workspaces/` replaces `/api/auth/workspace/`.
- `GET /api/auth/workspace/members/<id>/` lets owners and managers view anyone in their store, including themselves and the owner. Changing and removing members is still restricted by role.
- Deactivate and activate members: `POST /api/auth/workspace/members/<id>/deactivate/` and `/activate/`. A deactivated person is signed out and can't sign in, but keeps their account and role. Members now also show their last sign-in.
- Member history: `GET /api/auth/workspace/members/<id>/history/` lists sign-ins, password changes, role changes, and deactivations, with who made them. It is stored in Django's admin log and visible to whoever manages the member.
- New sign-in, sign-up, and password pages. Errors appear beside the field they belong to.
- Accounts API rebuilt on DRF ViewSets. Djoser and its unused endpoints (`/api/auth/users/`, `/api/auth/jwt/verify/`) are removed; use `GET /api/auth/profile/` instead of `/api/auth/users/me/`. `GET /api/auth/workspace/members/` returns a plain list.
- The role is stored only on the store membership; `UserProfile.role` is removed.
- `seed_data` no longer creates demo accounts or runs when the development container starts. `seed_data --username <name>` adds 29 sample products in 9 categories to that person's store.
- New design: top bar with the logo and a profile menu; a sidebar with your profile link and grouped page links; a footer; a white and light gray theme with teal accents, and shared page components, including a `Container` that centers content and a `UserHandle` that shows a person's avatar, name, and email. Sign-in pages use their own centered layout.
- Navigation and pages follow the user's role. Cashiers no longer see an error on the overview, and are redirected from pages meant for owners and managers.
- The server status label is replaced by a banner that appears only when the server can't be reached.
- Each store has its own categories, and barcodes are unique per store instead of across all stores. Existing categories are copied to the stores that use them.
- Reorganized the frontend into feature folders under `frontend/src/routes/`, each with its own API, schema, type, query, and component layers, and replaced `src/api/client.ts` with `src/lib/api-client.ts`.
- Split the inventory page into `/products` (catalog and categories) and `/inventory` (stock levels, adjustments, and history).
- Moved the sign-in check to the root route so new routes are protected by default, and added Zod validation for forms and search params.
- Flattened repository layout by moving `backend/`, `frontend/`, and `nginx/` (`nginx/nginx.conf`) to the repository root, moving `docker-compose.yml` to the root, and removing `src/`, `tests/`, `deploy/`, and `docker/`.
- Placed `Dockerfile` and `.dockerignore` directly inside `backend/` and `frontend/`, using optimized multi-stage builds (`dev` and `production` targets) with Gunicorn + WhiteNoise on the backend and Nginx static serving on the frontend.
- Added `docker-compose.dev.yml` for containerized local development with PostgreSQL, Django hot reload, and Vite HMR, and configured Docker secrets (`_FILE` pattern with `secrets/` ignored by Git) in `docker-compose.yml`.
- Added reusable composite actions (`.github/actions/setup-backend`, `.github/actions/setup-frontend`), `.github/workflows/branch-policy.yml`, and `.github/workflows/deploy.yml`, and updated `.github/workflows/ci.yml`.
- Removed `backend/database/` (moved seed data to `backend/fixtures/initial_data.json`), configured Django `config/` settings/URLs/DRF/CORS/Swagger, and wired API endpoints.
- Replaced frontend scaffold with React + TypeScript + Vite + TanStack Router + TanStack Query (native `fetch`) + Tailwind CSS v4 + `shadcn/ui` wired to the Django API.
