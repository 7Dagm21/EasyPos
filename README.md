# EasyPOS — Centralized Retail Point-of-Sale and Inventory Management System

**Course:** Software Configuration Management (SWEG5103) — Section B, Group 3  
**Institution:** Addis Ababa Science and Technology University (AASTU)  
**Instructor:** Inst. Yimer Amdie  

## Overview

EasyPOS is a web-based retail Point-of-Sale (POS) and inventory management application built for the SWEG5103 Software Configuration Management mini project. It supports cashier authentication, product inventory lookup, sales checkout with stock decrement validation, and daily reconciliation.

## Group 3 Team & SCM Roles

| Member | Student ID | SCM Role & Ownership |
| :--- | :--- | :--- |
| Dagmawit Yoseph | ETS 0358/15 | Project Manager / Team Lead & Configuration Manager |
| Dagmawit Alemayehu | ETS 0357/15 | Frontend & UI/UX Module Owner |
| Dagmawit Tibebu | ETS 0360/15 | Quality Assurance, Reviewer & Audit Lead |
| Eyosiyas Gezahegn | ETS 0507/15 | Backend & Database Module Owner |
| Yohannes Getachew | ETS 0390/15 | Release Responsible & DevOps Lead |

## Repository Structure

```text
EasyPos/
├── .github/
│   ├── ISSUE_TEMPLATE/change_request.md   # Formal Change Request (CR) template
│   ├── actions/
│   │   ├── setup-backend/action.yml       # Reusable Python/Django setup action
│   │   ├── setup-frontend/action.yml      # Reusable Node/Vite setup action
│   │   └── verify-pr-merge/action.yml     # Reusable ref & merged-PR verification action
│   └── workflows/
│       ├── branch-policy.yml              # Enforce PR-only changes on main, master, and prod
│       ├── ci.yml                         # GitHub Actions CI verification
│       └── deploy.yml                     # Production image build & deployment pipeline
├── backend/
│   ├── apps/                              # Django apps (accounts, inventory, sales, reconciliation)
│   ├── config/                            # Django project settings, URLs, WSGI/ASGI
│   ├── tests/                             # Backend unit & API tests
│   ├── .dockerignore
│   ├── .env.example                       # Sanitized backend environment template
│   ├── Dockerfile
│   ├── Pipfile                            # Pipenv dependency manifest
│   ├── Pipfile.lock                       # Locked Python dependency graph
│   ├── manage.py
│   ├── pyproject.toml                     # Pytest / Django project settings
│   └── requirements.txt
├── docs/
│   ├── configuration-management/          # SCMP, CI Register, Audit reports
│   ├── design/                            # Software Architecture Document (SAD)
│   └── requirements/                      # Software Requirements Specification (SRS)
├── frontend/
│   ├── src/
│   │   ├── auth/                          # Session storage & AuthContext
│   │   ├── components/                    # Shared components (ui/ holds shadcn/ui)
│   │   ├── lib/                           # Fetch client, query keys & shared helpers
│   │   ├── routes/                        # One folder per feature: route, API, schema, queries, UI
│   │   ├── index.css                      # Tailwind CSS v4 entrypoint
│   │   └── main.tsx
│   ├── tests/                             # Frontend tests
│   ├── .dockerignore
│   ├── .env.example                       # Sanitized frontend environment template
│   ├── Dockerfile
│   ├── components.json                    # shadcn/ui configuration
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── nginx/
│   └── nginx.conf                         # Nginx reverse-proxy configuration
├── releases/
│   └── EPOS-BL-001/                       # Baseline 1 manifest location
├── .gitignore                             # Ignored build/cache/secret patterns
├── CHANGELOG.md                           # Controlled release & change history
├── docker-compose.dev.yml                 # Local development stack (Postgres, Django, Vite)
└── docker-compose.yml                     # Production stack (Postgres, Gunicorn, Nginx)
```

## SCM Workflow & Conventions (`EPOS-SCMP-001`)

- **Branching:** `main`, `master`, and `prod` are protected branches—direct pushes are disabled and all changes must be developed on isolated `feature/*`, `fix/*`, `hotfix/*`, etc. branches and integrated via Pull Requests.
- **Commit Messages:** Follow Conventional Commits (e.g., `feat(backend): ...`, `chore(config): ...`, `docs(repo): ...`) and reference relevant CI IDs (`EPOS-[CATEGORY]-[NNN]`) when applicable.
- **Change Control:** Formal changes to baselined CIs are submitted using `.github/ISSUE_TEMPLATE/change_request.md`.

## Local Setup & Verification

### Option 1: Docker Development Stack (No Local DB Setup Needed)
1. Optionally copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` (defaults are provided).
2. Start PostgreSQL, Django, and Vite with hot reload:
   ```bash
   docker compose -f docker-compose.dev.yml up --build
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:8000/api/health/`
   - PostgreSQL: `localhost:5433` (override host port via `POSTGRES_HOST_PORT`)
3. For production-like verification behind Nginx (`http://localhost`) using Docker secrets (created outside git in `./secrets/`):
   ```bash
   mkdir -p secrets
   printf '%s\n' 'replace-with-strong-postgres-password' > secrets/postgres_password.txt
   printf '%s\n' 'replace-with-strong-django-secret-key' > secrets/django_secret_key.txt
   # For sending email and storing pictures. Leave them empty to go without.
   printf '%s\n' 'your-email-app-password' > secrets/email_host_password.txt
   printf '%s\n' 'cloudinary://<API key>:<API secret>@<cloud name>' > secrets/cloudinary_url.txt
   docker compose up --build
   ```
   Set `EMAIL_HOST_USER` to the address to send from, and `FRONTEND_BASE_URL` to the site's address, in the shell or a root `.env` file.

### Option 2: Direct Local Setup (SQLite / Host Python & Node)
1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` if needed (never commit `.env`).
2. Install backend dependencies and run Django checks/tests:
   ```bash
   pip install -r backend/requirements.txt
   python3 backend/manage.py check
   python3 backend/manage.py test tests --verbosity=2
   ```
3. Install frontend dependencies and start the Vite dev server (proxies `/api` to `http://127.0.0.1:8000`):
   ```bash
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```
