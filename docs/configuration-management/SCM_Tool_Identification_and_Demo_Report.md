# Software Configuration Management (SWEG5103)
## Group Assignment: Tool Identification, SCM Process Mapping & Live Demonstration Report

**Project:** EasyPOS — Centralized Retail Point-of-Sale and Inventory Management System  
**Institution:** Addis Ababa Science and Technology University (AASTU)  
**Department:** Software Engineering  
**Course:** SWEG5103 — Software Configuration Management (Section B, Group 3)  
**Instructor:** Inst. Yimer Amdie  
**Repository:** `https://github.com/7Dagm21/EasyPos`  

---

### Group 3 Contributors & SCM Ownership

| Member Name | Student ID | Primary SCM Role & Ownership |
| :--- | :--- | :--- |
| **Dagmawit Yoseph** | ETS 0358/15 | Project Manager / Team Lead & Configuration Manager |
| **Dagmawit Alemayehu** | ETS 0357/15 | Frontend & UI/UX Module Owner (`frontend/`) |
| **Dagmawit Tibebu** | ETS 0360/15 | Quality Assurance, Reviewer & Audit Lead (`backend/tests/`, `frontend/tests/`) |
| **Eyosiyas Gezahegn** | ETS 0507/15 | Backend & Database Module Owner (`backend/`) |
| **Yohannes Getachew** | ETS 0390/15 | Release Responsible & DevOps Lead (`.github/`, `Dockerfile`s, Compose, `nginx/`) |

---

## Executive Summary

EasyPOS is a full-stack retail Point-of-Sale (POS) and inventory management web application built with **Django 5.1.3 + Django REST Framework + Djoser + SimpleJWT** on the backend (`backend/`), **React 18 + TypeScript + Vite 6 + TanStack Router + TanStack Query (native `fetch`) + Tailwind CSS v4 + shadcn/ui** on the frontend (`frontend/`), and **PostgreSQL 16 + Nginx 1.27 + multi-stage Docker Compose** for development and production deployment.

Rather than relying on manual file copies or ad-hoc branching, Group 3 treats configuration management as code. Version control, change governance, CI verification, fork-safe branch protection, deterministic dependency locking, and containerized delivery are all versioned directly inside the repository and enforced automatically.

---

## 1. Repository Evidence Audit & Pre-Demo Readiness

Before mapping tools or scripting the live presentation, the live `EasyPos` repository was inspected across Git state, directory layout, workflows, dependency manifests, tests, and running application code.

### 1.1 Verified Repository State

- **Git Branches Observed (`git branch -a`):**
  - Local: `main` (HEAD at commit `a1b5fb4`)
  - Remote tracking: `origin/main`, `origin/feature/d3-backend-core-and-tests`, `origin/feature/d3-repo-docs-and-config`, `origin/feature/deliverable-2-ci-register`
- **Verified Commit History Snapshot (`git log --oneline`):**
  - `94cbfc7` — `Initialize EasyPos folder structure and baseline placeholders`
  - `cd5a1dc` — `complete EasyPos modules`
  - `f9d96ea` — `chore(config): add .gitignore, .env.example, and CR template [EPOS-CFG-003 EPOS-CFG-004 EPOS-CFG-005]`
  - `7e86f75` / `7e4b0a4` — `Merge pull request #1 from 7Dagm21/feature/d3-repo-docs-and-config` (`README.md`, `CHANGELOG.md` `[EPOS-DOC-001 EPOS-DOC-004]`)
  - `5b2bb2f` / `3c1731a` / `83d6fc0` — `Merge pull request #2 from 7Dagm21/feature/d3-backend-core-and-tests` (`[EPOS-SRC-001 EPOS-DBS-001 EPOS-TST-001 EPOS-CFG-002]`)
  - `9586a04`..`a1b5fb4` — Architecture flattening, multi-stage Dockerfiles + Nginx + Docker secrets, reusable GitHub Actions + `branch-policy.yml` + `deploy.yml`, Django models/Pipfile lock, React + TanStack Router/Query + Tailwind CSS v4 + shadcn/ui, and `implementation-plan.md` / `AGENTS.md`.
- **Verified Full-Stack Application & Test Results:**
  - `backend/.venv/bin/python backend/manage.py check` → `System check identified no issues (0 silenced).`
  - `backend/.venv/bin/python backend/manage.py makemigrations --check --dry-run` → `No changes detected`
  - `backend/.venv/bin/python backend/manage.py test tests --verbosity=2` → `Ran 7 tests ... OK` (covers CORS + `/api/health/`, Djoser JWT `/api/auth/jwt/create/`, `/api/auth/jwt/refresh/`, `/api/auth/users/me/`, auth protection including `POST /api/auth/users/`, atomic checkout + rollback on insufficient stock, inventory CRUD/search, idempotent `seed_data`, and Docker `_FILE` secret resolution via `get_env_or_secret()`).
  - `(cd backend && .venv/bin/pytest -v)` → `7 passed`
  - `npm --prefix frontend run build` (`vite build && tsc --noEmit`) → `✓ built in 2.74s` with zero TypeScript errors.
  - `docker compose config --quiet` & `docker compose -f docker-compose.dev.yml config --quiet` → exit `0`.
  - `docker build --check` across `backend` (`dev`, `production`) and `frontend` (`dev`, `production`) → `4/4` passed (`Check complete, no warnings found.`).

### 1.2 Inconsistencies Flagged & Quick Pre-Demo Fixes

During inspection, five concrete repository inconsistencies were identified so the team can resolve them cleanly before the live evaluation:

| # | Observation / Inconsistency | Evidence in Repo | Recommended Quick Fix Before Demo |
| :--- | :--- | :--- | :--- |
| **1** | **Uncommitted Phase 1 & Docker caching changes sitting on local `main`** | `git status --short` shows uncommitted changes for Djoser auth wiring, `seed_data.py`, frontend `_authenticated/` routes, `docker-compose.dev.yml` (`5433:5432`), and `Dockerfile` cache mounts. Direct pushes to `main` are blocked by `branch-policy.yml`. | Create a feature branch (`git checkout -b feature/phase1-djoser-pos-demo`), commit using Conventional Commits, push, and merge into `main` via a reviewed Pull Request (PR #3). |
| **2** | **`EPOS-CID-001` exists only on a separate remote branch and uses legacy `src/` paths** | `docs/configuration-management/` on `main` currently holds only `.gitkeep`. `origin/feature/deliverable-2-ci-register` holds `EPOS-CID-001.md` / `.docx` referencing `src/backend/`, `src/frontend/`, `src/deploy/`, and `tests/backend/`. | Merge or cherry-pick `EPOS-CID-001.md` to `main` and update its paths to the flattened root layout (`backend/`, `frontend/`, `nginx/`, `backend/tests/`, `frontend/tests/`), plus add new CIs (`branch-policy.yml`, `deploy.yml`, `.github/actions/*`, `Dockerfile`s). |
| **3** | **Missing baseline/release Git tags & unpopulated manifest/docs** | `git tag -l` returns zero tags. `releases/EPOS-BL-001/baseline_manifest.md`, `docs/requirements/SRS.md`, `docs/design/SAD.md`, and `EPOS-SCMP-001` on `main` are `0`-byte placeholders or absent. | Populate `releases/EPOS-BL-001/baseline_manifest.md` (with CI versions & commit SHA) and create an annotated tag (`git tag -a baseline/EPOS-BL-001 -m "Baseline EPOS-BL-001"`) after PR merge; commit `SRS.md`, `SAD.md`, and `EPOS-SCMP-001.md`. |
| **4** | **Outdated seed note in `CHANGELOG.md`** | `CHANGELOG.md` line 20 mentions moving seed data to `backend/fixtures/initial_data.json`, whereas fixtures were later replaced by the idempotent management command `backend/apps/accounts/management/commands/seed_data.py`. | Update `CHANGELOG.md` `[Unreleased]` entry to reference `python manage.py seed_data`, Djoser JWT authentication, and BuildKit `Pipfile.lock` caching before tagging. |
| **5** | **Placeholder frontend test file** | `frontend/tests/placeholder.test.tsx` is `0` bytes (`jest` is listed in `frontend/package.json` `scripts.test`, while CI currently runs `npm run build`). | Either add a real smoke test in `frontend/tests/` (and wire it into `ci.yml`) or explicitly state during the demo that frontend verification in `ci.yml` currently covers production bundling + strict TypeScript (`vite build && tsc --noEmit`). |

---

## 2. Task 1 — Identify & Analyze SCM Tools Used in EasyPOS

| SCM Tool / Category | Specific EasyPOS Artifacts | Core Role in Project |
| :--- | :--- | :--- |
| **1. Git (Distributed VCS)** | `.git/`, `.gitignore`, local/remote branches, commit history, tags | Tracks every line-level revision, supports isolated feature development, binds commits to CI IDs, and provides immutable cryptographic hashes (`SHA-1`) for baselines and rollbacks. |
| **2. GitHub (Platform & Governance)** | `https://github.com/7Dagm21/EasyPos`, PRs (`#1`, `#2`), `.github/ISSUE_TEMPLATE/change_request.md` | Centralizes collaboration, hosts Pull Request peer reviews, tracks Change Requests via standardized Issue templates, and acts as the authoritative remote state for CI/CD events. |
| **3. GitHub Actions (CI/CD & Policy Automation)** | `.github/workflows/ci.yml`, `branch-policy.yml`, `deploy.yml`; `.github/actions/{setup-backend,setup-frontend,verify-pr-merge}/action.yml` | Automates structural checks, Django & frontend verification, fork-safe PR-only enforcement on `main`/`master`/`prod`, and GHCR container builds + SSH deployment. |
| **4. Dependency & Environment Lock Tools** | `backend/Pipfile`, `backend/Pipfile.lock`, `backend/requirements.txt`, `frontend/package.json`, `frontend/package-lock.json`, `backend/.env.example`, `frontend/.env.example`, `secrets/` (gitignored) | Guarantees deterministic, reproducible package resolution across developer laptops, CI runners, and Docker images while separating configuration templates from runtime secrets. |
| **5. Docker, Docker Compose & Nginx** | `backend/Dockerfile`, `frontend/Dockerfile`, `backend/.dockerignore`, `frontend/.dockerignore`, `docker-compose.dev.yml`, `docker-compose.yml`, `nginx/nginx.conf` | Packages backend, frontend, PostgreSQL, and reverse proxy into version-controlled, immutable runtime environments with BuildKit dependency caching and Docker Secrets support. |

### Detailed Tool-by-Tool Analysis

#### 2.1 Git (Distributed Version Control)
- **Role:** Primary version control engine recording snapshots of code, configuration, docs, and container definitions.
- **Why Chosen:** Enables offline parallel development across 5 team members without overwriting each other's modules, preserves complete blame/audit history, and supports lightweight topic branching (`feature/d3-repo-docs-and-config`, `feature/d3-backend-core-and-tests`, `feature/deliverable-2-ci-register`).
- **EasyPOS Conventions:**
  - **Conventional Commits + CI Traceability:** Commits follow `<type>(<scope>): <summary> [CI-IDs]`, e.g., `test(backend): add unit tests and update CI test workflow [EPOS-TST-001 EPOS-CFG-002]` (`3c1731a`) and `chore(config): add .gitignore, .env.example, and CR template [EPOS-CFG-003 EPOS-CFG-004 EPOS-CFG-005]` (`f9d96ea`).
  - **Ignore Hygiene (`.gitignore`):** Explicitly excludes `.venv/`, `node_modules/`, `*.sqlite3`, `db.sqlite3`, `frontend/src/routeTree.gen.ts`, `.env`, `.env.*` (except `!.env.example`), and `secrets/` so local build outputs and credentials never pollute version control.
- **Strengths:** Full cryptographic history, fast local branching/diffing, seamless integration with GitHub PRs and baseline tags.
- **Limitations:** Git alone does not prevent someone from running `git push origin main` locally or committing unpinned dependencies; therefore Git must be paired with GitHub PR workflows, `.github/workflows/branch-policy.yml`, and lockfiles.

#### 2.2 GitHub (Remote Hosting, PRs & Change Request Issues)
- **Role:** Single source of truth for team collaboration, peer code review, and formal Change Control Board (CCB) issue intake.
- **Why Chosen:** Integrates Pull Request approvals (`Merge pull request #1`, `#2`), Issue forms (`.github/ISSUE_TEMPLATE/change_request.md`), container registry (`ghcr.io`), and event-driven CI/CD triggers in one platform.
- **EasyPOS Implementation:**
  - **Change Request Intake (`.github/ISSUE_TEMPLATE/change_request.md`):** Structured around `EPOS-SCMP-001 Appendix A` with Request ID (`CR-2026-NNN`), Requester Name & Role, Change Category (`Corrective`/`Adaptive`/`Perfective`/`Preventive`/`Emergency`), Affected CI IDs, Technical Risk & DB Migration Impact, CCB Disposition, Verification Evidence, and Closure PR `#`.
- **Strengths:** Links every requirement/CR issue directly to a branch, commit SHA, CI status check, and merged PR number (`#1`, `#2`).
- **Limitations:** GitHub's built-in branch protection rulesets can be restricted on certain free/private repo configurations or bypassed if misconfigured; EasyPOS supplements repository settings with scripted GitHub Actions policy checks (`branch-policy.yml`).

#### 2.3 GitHub Actions (CI Verification, Fork-Safe Branch Policy & CD)
- **Role:** Automated gatekeeper for structural integrity, automated tests/builds, branch protection enforcement, and deployment.
- **Why Chosen:** Native to GitHub with reusable composite actions (`.github/actions/*`), eliminating duplicated setup logic across `ci.yml` and `deploy.yml`.
- **EasyPOS Workflows & Reusable Actions:**
  - `.github/actions/setup-backend/action.yml` & `.github/actions/setup-frontend/action.yml`: Standardizes Python `3.12` (`actions/setup-python@v7` caching `backend/requirements.txt`) and Node `22` (`actions/setup-node@v7` caching `frontend/package-lock.json` + `npm ci`).
  - `.github/actions/verify-pr-merge/action.yml`: Validates `github.ref` against `^refs/heads/(main|master|prod)$`, rejects `forced` or `deleted` pushes, and queries `/repos/{repo}/commits/{sha}/pulls` to verify a merged PR exists targeting that exact branch and repository.
  - `.github/workflows/branch-policy.yml`: Runs `push-policy` on direct pushes to protected branches and `pr-policy` on `pull_request_target` **without `actions/checkout`** (preventing untrusted fork code execution), detecting forks (`head.repo.fork`, empty/mismatched `head.repo.full_name`), blocking fork PRs originating from protected branch names (`main|master|prod`), and blocking fork edits under `.github/`.
  - `.github/workflows/ci.yml`: Validates required directory/file layout (`docs`, `backend`, `frontend`, `nginx`, `releases`, Compose & Dockerfiles), runs `docker compose config --quiet` and `docker compose -f docker-compose.dev.yml config --quiet`, runs `python backend/manage.py check` + `manage.py test tests --verbosity=2`, and executes `npm run build` (`vite build && tsc --noEmit`).
  - `.github/workflows/deploy.yml`: Triggered on push to `main` or manual `workflow_dispatch`, enforces `refs/heads/main` or `refs/heads/prod`, runs `verify-and-test`, builds/pushes `production` Docker images to `ghcr.io` (`docker/setup-buildx-action@v4`, `login-action@v4`, `metadata-action@v6`, `build-push-action@v7`), and deploys via SSH when `vars.DEPLOY_HOST` is configured.
- **Strengths:** Reusable composite actions prevent workflow drift; fork-safe `pull_request_target` policy closes common CI bypass vectors; `ci.yml` verifies both code and infrastructure configuration on every PR.
- **Limitations:** `branch-policy.yml` runs *after* a direct push event fires rather than blocking at Git pre-receive time (it fails the check/pipeline cleanly unless paired with GitHub Branch Protection Rules blocking push at the remote); CI runners execute backend tests against SQLite rather than spinning up a live PostgreSQL service container.

#### 2.4 Dependency & Environment Lock Tools
- **Role:** Locks exact third-party package versions and separates sanitized config templates from sensitive secrets.
- **Why Chosen:** Prevents "works on my machine" drift (e.g., an unpinned `pip install djoser` originally attempted to upgrade Django 5.1.3 to 6.1.4; pinning `Django = "==5.1.3"` and `djoser = "==2.3.5"` in `backend/Pipfile` + locking `backend/Pipfile.lock` eliminated that breakage).
- **EasyPOS Artifacts:**
  - **Backend:** `backend/Pipfile` + `backend/Pipfile.lock` (verified synchronized via `pipenv verify`), plus `backend/requirements.txt` used by CI `setup-backend`.
  - **Frontend:** `frontend/package.json` + `frontend/package-lock.json` installed strictly via `npm ci`.
  - **Environment Hygiene & Secrets:** `backend/.env.example` and `frontend/.env.example` document expected variables safely. In production (`docker-compose.yml`), sensitive values are never hardcoded or committed; `get_env_or_secret()` in `backend/config/settings.py` reads Docker Secret files mounted at `/run/secrets/postgres_password` and `/run/secrets/django_secret_key` via `*_FILE` environment variables, while `secrets/` is ignored in `.gitignore`.
- **Strengths:** Cryptographic hash verification (`Pipfile.lock`, `package-lock.json`), safe onboarding templates, zero secrets in Git history.
- **Limitations:** Maintaining both `Pipfile.lock` (used by `backend/Dockerfile`) and `requirements.txt` (used by `.github/actions/setup-backend`) requires discipline (`pipenv requirements > requirements.txt`) whenever Python packages change.

#### 2.5 Docker, Docker Compose & Nginx
- **Role:** Version-controlled container builds, multi-service orchestration, and reverse-proxy routing.
- **Why Chosen:** Removes host OS dependency conflicts (no local PostgreSQL server setup needed; avoids host port `5432` conflicts by mapping `"127.0.0.1:${POSTGRES_HOST_PORT:-5433}:5432"` in `docker-compose.dev.yml`) and ensures identical production builds via `target: production`.
- **EasyPOS Optimizations:**
  - **`backend/Dockerfile`** (`base` → `builder` → `dev-builder` | `production`): Copies `Pipfile` and `Pipfile.lock` *before* source code, installs into `/opt/venv` (`VIRTUAL_ENV=/opt/venv`), and uses BuildKit cache mounts (`--mount=type=cache,target=/root/.cache/pip` and `/root/.cache/pipenv`). `dev` uses `dev-builder` (with `pytest`/`pytest-django`, hot-reload `runserver`, auto `migrate`, and idempotent `seed_data`), while `production` copies only production `/opt/venv` from `builder`, collects static files via WhiteNoise, runs as non-root `appuser`, and launches Gunicorn (`config.wsgi:application`).
  - **`frontend/Dockerfile`** (`deps` → `dev` | `builder` → `production`): Copies `package.json` and `package-lock.json` first and runs `npm ci --no-audit --no-fund` with `--mount=type=cache,target=/root/.npm` before copying source; `production` serves compiled `/app/dist` via `nginx:1.27-alpine` with gzip and 1-year immutable asset caching.
  - **`nginx/nginx.conf`:** Single production gateway on `:80` routing `/api/`, `/admin/`, and `/static/` to `backend:8000` and `/` to `frontend:80`.
- **Strengths:** Fast incremental rebuilds (dependencies only reinstall when `Pipfile`/`Pipfile.lock` or `package*.json` change), non-root production backend, unified `dev` and `prod` topologies.
- **Limitations:** BuildKit cache mounts require Docker BuildKit (enabled by default in modern Docker 29.x); anonymous `/app/node_modules` volume in `docker-compose.dev.yml` requires `-V` on `up --build` when `package-lock.json` changes.

---

## 3. Task 2 — Mapping SCM Tools to the 6 Key SCM Process Activities

### 3.1 Master Activity-to-Tool Mapping Matrix

| # | SCM Process Activity | Tools Applied in EasyPOS | Concrete Repository Evidence (Paths & Rules) | Group 3 Owner(s) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Configuration Management Planning** | Git, GitHub Markdown governance docs, `AGENTS.md`, `.agents/skills/` | `README.md` (workflow & team roles), `implementation-plan.md`, `AGENTS.md`, `docs/configuration-management/` (`EPOS-SCMP-001` planned), `.agents/skills/{easypos-backend,easypos-frontend,easypos-devops}/SKILL.md` | **Dagmawit Yoseph** (Configuration Manager) |
| **2** | **Configuration Identification** | Git directory taxonomy, `.gitignore`, `.dockerignore`, CI Naming Scheme, Lockfiles | `EPOS-CID-001` (`EPOS-[CATEGORY]-[NNN]`, categories `REQ`, `DSG`, `SRC`, `DBS`, `TST`, `CFG`, `DOC` on `origin/feature/deliverable-2-ci-register`), logical module CIs under `backend/apps/{accounts,inventory,sales,reconciliation}/`, `frontend/src/`, `docs/`, `releases/EPOS-BL-001/`, `.gitignore`, `backend/.dockerignore`, `frontend/.dockerignore` | **Dagmawit Yoseph** (Register), **Eyosiyas Gezahegn** (`backend/`), **Dagmawit Alemayehu** (`frontend/`) |
| **3** | **Configuration (Change) Control** | Git branching, GitHub PRs, GitHub Issue Forms, GitHub Actions `branch-policy.yml` | `.github/ISSUE_TEMPLATE/change_request.md` (`EPOS-SCMP-001 Appendix A`), `.github/workflows/branch-policy.yml`, `.github/actions/verify-pr-merge/action.yml`, feature branches (`feature/d3-repo-docs-and-config`, `feature/d3-backend-core-and-tests`) | **Dagmawit Yoseph** (CCB Chair), **Yohannes Getachew** (Policy Workflows), **All Members** (PRs) |
| **4** | **Configuration Status Accounting** | Git log & PR history, Keep-a-Changelog, SemVer + Doc versioning in CI Register | `CHANGELOG.md` (`Keep a Changelog 1.1.0` + `SemVer 2.0.0`), GitHub PRs `#1` & `#2`, Git commit history with `[EPOS-xxx-yyy]` tags, `EPOS-CID-001` lifecycle states (`Planned` → `In Development` → `Under Review` → `Approved/Baselined`) | **Dagmawit Yoseph** (Register Status), **Yohannes Getachew** (`CHANGELOG.md`) |
| **5** | **Configuration Auditing** | GitHub Actions (`ci.yml`, `verify-pr-merge`), Django `manage.py check`/`test`, `pytest-django`, Vite + `tsc --noEmit`, `docker build --check` | `.github/workflows/ci.yml`, `.github/actions/{setup-backend,setup-frontend}/action.yml`, `backend/tests/test_api.py` (7 integration tests), `frontend/tests/placeholder.test.tsx`, `backend/pyproject.toml` | **Dagmawit Tibebu** (QA, Reviewer & Audit Lead) |
| **6** | **Release Management & Delivery** | Git baseline/release directories & tags, Docker multi-stage builds, Compose, Nginx, `deploy.yml`, Docker Secrets | `releases/EPOS-BL-001/baseline_manifest.md`, `.github/workflows/deploy.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.dev.yml`, `docker-compose.yml`, `nginx/nginx.conf`, `backend/.env.example`, `frontend/.env.example` | **Yohannes Getachew** (Release Responsible & DevOps Lead), **Dagmawit Yoseph** (Baseline Approval) |

### 3.2 Activity-by-Activity Explanation

1. **Planning:** Defines roles, branching rules (`main`/`master`/`prod` protected), commit format, environment secret boundaries, and project verification commands upfront in `README.md`, `AGENTS.md`, `implementation-plan.md`, and `docs/configuration-management/` (`EPOS-SCMP-001`). This ensures all five members follow one repeatable workflow before touching code.
2. **Identification:** Rather than tracking individual volatile build outputs or thousands of library files, EasyPOS groups source modules logically (`backend/apps/accounts`, `inventory`, `sales`, `reconciliation`; `frontend/src/routes/<feature>`, `auth`, `lib`, `components`) under the `EPOS-[CATEGORY]-[NNN]` identifier standard, while `.gitignore` and `.dockerignore` cleanly exclude `.venv/`, `node_modules/`, `routeTree.gen.ts`, `.env`, `secrets/`, and `*.sqlite3`.
3. **Control:** Every modification to controlled baselines enters through an Issue using `.github/ISSUE_TEMPLATE/change_request.md` (recording risk, affected CIs, DB migration impact, and CCB decision), is implemented on an isolated `feature/*` or `fix/*` branch, and must pass `.github/workflows/branch-policy.yml`—which blocks direct/forced pushes to `main`/`master`/`prod` via `verify-pr-merge` and prevents fork PRs from altering `.github/` workflows.
4. **Status Accounting:** Project state is continuously answerable from three synchronized records: `git log` / GitHub PRs (`#1`, `#2`) linking commit SHAs to CI IDs, `CHANGELOG.md` summarizing user-visible changes under `[Unreleased]` and versioned releases, and `EPOS-CID-001` recording exact CI versions (`MAJOR.MINOR` for docs, `MAJOR.MINOR.PATCH` for code/config) and lifecycle status.
5. **Auditing:** Functional and physical configuration audits are partially automated on every commit/PR by `.github/workflows/ci.yml` (`verify-structure`, `docker compose config --quiet`, Django `manage.py check`, `backend/tests/test_api.py`, and frontend `vite build && tsc --noEmit`) and manually verified by **Dagmawit Tibebu** (QA & Audit Lead) during PR review before merging or tagging baselines.
6. **Release Management:** Baselines are captured in `releases/EPOS-BL-001/baseline_manifest.md`, while `.github/workflows/deploy.yml` verifies `refs/heads/main` or `refs/heads/prod` + merged-PR origin, compiles slim `production` multi-stage Docker images tagged by Git SHA (`sha-<short>`) and `latest` to `ghcr.io`, and deploys `docker-compose.yml` + `nginx/nginx.conf` with file-backed Docker Secrets.

---

## 4. Task 3 — Practical Demonstration & Live Demo Script

### 4.1 Concrete EasyPOS SCM Examples to Highlight

1. **Traceable Conventional Commit + CI ID Linking (Git):**
   - Real commit `3c1731a` on PR `#2`: `test(backend): add unit tests and update CI test workflow [EPOS-TST-001 EPOS-CFG-002]` — shows exact linkage between test code (`backend/tests/test_api.py`), CI automation (`.github/workflows/ci.yml`), and CI Register identifiers.
2. **Fork-Safe Branch Protection Policy as Code (`.github/workflows/branch-policy.yml` + `verify-pr-merge`):**
   - `push-policy` inspects `/repos/{repo}/commits/{sha}/pulls` to reject any direct or forced push onto `main`, `master`, or `prod` without a merged PR targeting that exact ref.
   - `pr-policy` runs on `pull_request_target` without `actions/checkout`, preventing untrusted forks from running arbitrary code or editing `.github/`.
3. **Deterministic Locking & Image Layer Caching (`backend/Dockerfile`, `frontend/Dockerfile`):**
   - `backend/Dockerfile` pins `Python 3.12` + `Pipfile.lock` via `pipenv sync` with `--mount=type=cache` before any `.py` code is copied, so source edits never trigger redundant dependency downloads.
4. **Atomic POS Checkout & Security Configuration (`backend/apps/sales/views.py`, `backend/config/settings.py`):**
   - `checkout_view` wraps `Product.objects.select_for_update()` inside `transaction.atomic()`, rolling back the entire sale if any SKU lacks stock; `get_env_or_secret()` loads `/run/secrets/*` in production without putting passwords in Git.

---

### 4.2 Step-by-Step Timed Live Demo Runbook (Total: ~16 Minutes)

#### Pre-Demo Preparation Checklist (Run 10 Minutes Before Presentation)
1. Ensure working tree changes are committed via feature branch + merged PR into `main` (or cleanly stashed/checked out on the demo branch) and pull latest `main`.
2. Ensure local backend DB is migrated & seeded and servers are tested:
   ```bash
   backend/.venv/bin/python backend/manage.py migrate --noinput
   backend/.venv/bin/python backend/manage.py seed_data
   ```
3. Have **2 terminal tabs** + **1 browser window** ready:
   - **Browser Tab 1:** GitHub repo (`https://github.com/7Dagm21/EasyPos`) showing Code, Pull Requests (`#1`, `#2`), Actions, and New Issue (`Change Request (CR)`).
   - **Browser Tab 2:** Live EasyPOS app (`http://localhost:5173`).
   - **Browser Tab 3:** Swagger API Docs (`http://127.0.0.1:8000/api/docs/`).

---

#### Segment 1: SCM Planning, Repository Taxonomy & Git Traceability (~3 mins) — **Dagmawit Yoseph (Configuration Manager)**
1. Open terminal in repo root and display clean flattened structure & Git commit traceability:
   ```bash
   git log --oneline --decorate -n 10
   ```
   - Point out PR merges (`#1`, `#2`), Conventional Commits, and CI tags like `[EPOS-SRC-001 EPOS-DBS-001]` and `[EPOS-TST-001 EPOS-CFG-002]`.
2. Open [README.md](file:///home/yohannes/projects/EasyPos/README.md) and [.gitignore](file:///home/yohannes/projects/EasyPos/.gitignore) to show team SCM roles, CI exclusion rules (`.venv/`, `node_modules/`, `.env`, `secrets/`, `*.sqlite3`, `routeTree.gen.ts`), and `git status` cleanliness.
3. In GitHub UI → **Issues → New Issue → Change Request (CR)** (backed by [.github/ISSUE_TEMPLATE/change_request.md](file:///home/yohannes/projects/EasyPos/.github/ISSUE_TEMPLATE/change_request.md)): show how formal changes specify `CR-2026-NNN`, affected CI IDs, DB migration impact, and CCB sign-off.

---

#### Segment 2: Change Control, Branch Policy & Automated Audit (~3 mins) — **Dagmawit Tibebu (QA & Audit Lead)**
1. In GitHub UI → **Actions**, show `EasyPOS CI Verification` (`ci.yml`) and `Branch Protection Policy` (`branch-policy.yml`), and inspect PR `#2` (`feature/d3-backend-core-and-tests` → `main`).
2. Briefly show [.github/workflows/branch-policy.yml](file:///home/yohannes/projects/EasyPos/.github/workflows/branch-policy.yml) and [.github/actions/verify-pr-merge/action.yml](file:///home/yohannes/projects/EasyPos/.github/actions/verify-pr-merge/action.yml) (explaining how direct/force pushes and fork edits to `.github/` fail automatically).
3. Run the live local audit suite in Terminal 1:
   ```bash
   backend/.venv/bin/python backend/manage.py check
   backend/.venv/bin/python backend/manage.py makemigrations --check --dry-run
   (cd backend && .venv/bin/pytest -v)
   npm --prefix frontend run build
   ```
   - Point out all `7 passed` Django/DRF tests (including JWT login, rollback on insufficient stock, and `_FILE` secret reading) and clean `vite build && tsc --noEmit`.

---

#### Segment 3: Live Backend & Database Integrity Demo (~3 mins) — **Eyosiyas Gezahegn (Backend & DB Owner)**
1. Start the Django API server in Terminal 1:
   ```bash
   backend/.venv/bin/python backend/manage.py runserver 127.0.0.1:8000
   ```
2. Show idempotent seeding output (or explain `seed_data.py` seeding `cashier1`/`1234`, `manager1`/`9999`, and `SKU-101`..`SKU-108`) and inspect [backend/config/urls.py](file:///home/yohannes/projects/EasyPos/backend/config/urls.py) (`/api/health/`, `/api/docs/`, `/api/auth/` via Djoser, `/api/inventory/`, `/api/sales/`, `/api/reconciliation/`).
3. Open `http://127.0.0.1:8000/api/docs/` in Browser Tab 3 to show OpenAPI schema documentation generated by `drf-spectacular`, and point to `transaction.atomic()` + `select_for_update()` in [backend/apps/sales/views.py](file:///home/yohannes/projects/EasyPos/backend/apps/sales/views.py).

---

#### Segment 4: Live Frontend POS & Full-Stack End-to-End Flow (~4 mins) — **Dagmawit Alemayehu (Frontend Owner)**
1. Start the Vite dev server in Terminal 2 (proxying `/api` → `http://127.0.0.1:8000`):
   ```bash
   npm --prefix frontend run dev
   ```
2. Open Browser Tab 2 (`http://localhost:5173`):
   - **Step A (Protected Route & Djoser JWT Login):** Unauthenticated visit redirects to `/login`. Verify header shows **`API OK`** badge. Sign in with seeded credentials **`cashier1` / `1234`** (note `/api/auth/jwt/create/` + `/api/auth/users/me/`).
   - **Step B (Dashboard `/`):** Show `POS Operations Dashboard` cards (`Today's Revenue`, inventory valuation, and low-stock alert table highlighting `SKU-103 Whole Milk (1L)` stock `4` and `SKU-106 Sunflower Cooking Oil (1L)` stock `3`).
   - **Step C (Inventory `/inventory`):** Search by `SKU` or name (e.g., `Coffee`), optionally restock `+5` or add a new SKU (`SKU-209`), demonstrating real PostgreSQL/SQLite persistence.
   - **Step D (Atomic POS Checkout `/checkout`):** Add `Roasted Coffee (250g)` (`SKU-101`, qty `2`), select payment method `Cash`, and submit checkout → show persisted receipt (`EPOS-...`), then verify stock decremented in real time (`25` → `23`).
   - **Step E (Daily Reconciliation `/reconciliation`):** Navigate to `Daily Reconciliation & Sales Log` to show updated `Today's Revenue`, receipt count, and the new receipt row immediately persisted in the sales table.

---

#### Segment 5: Containerization, Secrets Hygiene & Release Pipeline (~3 mins) — **Yohannes Getachew (Release & DevOps Lead)**
1. Validate both Compose stacks and Dockerfiles cleanly in Terminal 1:
   ```bash
   docker compose config --quiet
   docker compose -f docker-compose.dev.yml config --quiet
   docker build --check --target dev -f backend/Dockerfile backend
   docker build --check --target production -f frontend/Dockerfile frontend
   ```
2. Walk through:
   - **Dependency & BuildKit caching:** [backend/Dockerfile](file:///home/yohannes/projects/EasyPos/backend/Dockerfile) (`Pipfile`/`Pipfile.lock` + `pipenv sync` + `--mount=type=cache`) and [frontend/Dockerfile](file:///home/yohannes/projects/EasyPos/frontend/Dockerfile) (`package*.json` + `npm ci` + `--mount=type=cache`).
   - **Secrets hygiene:** [docker-compose.yml](file:///home/yohannes/projects/EasyPos/docker-compose.yml) mounting `/run/secrets/postgres_password` and `/run/secrets/django_secret_key` from gitignored `./secrets/`, plus [nginx/nginx.conf](file:///home/yohannes/projects/EasyPos/nginx/nginx.conf) reverse-proxying `/api/`, `/admin/`, `/static/`, and `/`.
   - **Production CD:** [.github/workflows/deploy.yml](file:///home/yohannes/projects/EasyPos/.github/workflows/deploy.yml) building `production` targets to `ghcr.io` only from verified PR merges on `main`/`prod`.
   - *(Optional live Docker stack check if Docker daemon & ports are free)*: `docker compose -f docker-compose.dev.yml up` (exposes Vite `:5173`, Django `:8000`, Postgres host port `5433`).

---

## 5. Task 4 — Benefits & Lessons Learned

### 5.1 Concrete Benefits Gained in EasyPOS

1. **Zero "Works on My Machine" Drift:** Locking Python via `Pipfile.lock` (`Django==5.1.3`, `djoser==2.3.5`) and Node via `package-lock.json` (`npm ci`), combined with `docker-compose.dev.yml`, guarantees every developer runs identical runtime versions without installing PostgreSQL on their host OS.
2. **Automated Safety Gates on Every Change:** `ci.yml` catches missing files, invalid Compose syntax, Django migration drift (`makemigrations --check --dry-run`), failing API tests, and TypeScript errors (`tsc --noEmit`) before code ever lands on `main`.
3. **Eliminated Credential Exposure Risk:** Separating `.env.example` templates from `.gitignore`d `.env` and `./secrets/` files (and testing `get_env_or_secret()` in `test_api.py`) prevents API keys or database passwords from entering Git history.
4. **Faster Container Builds:** Moving `Pipfile`/`Pipfile.lock` and `package*.json` copies above source code and adding BuildKit `--mount=type=cache` stops Docker from re-downloading all dependencies during normal code edits or single-package upgrades.
5. **End-to-End Auditability:** Commits (`3c1731a`), PRs (`#1`, `#2`), Change Request templates, and `CHANGELOG.md` trace cleanly between business requirements (`EPOS-REQ-001`), module code (`EPOS-SRC-001`, `EPOS-SRC-002`), and verification (`EPOS-TST-001`).

### 5.2 Practical Lessons Learned from Redesigning EasyPOS

1. **Flatten Directory Structure Early:** EasyPOS originally nested `src/backend/`, `src/frontend/`, `src/deploy/`, and `backend/database/` placeholders (`EPOS-CID-001`), which complicated Docker build contexts, import paths, and CI checks. Flattening to root-level `backend/`, `frontend/`, `nginx/`, and `docker-compose*.yml` simplified every build path and Compose volume mount.
2. **Pin Transitive Frameworks Explicitly:** Installing `djoser` unpinned initially pulled in `Django 6.1.4` and broke `Django==5.1.3` compatibility. Locking exact versions in `Pipfile` and regenerating `Pipfile.lock` immediately prevents silent major framework upgrades.
3. **Keep Build Order Aligned with Generated Artifacts:** In TanStack Router + TypeScript, `frontend/src/routeTree.gen.ts` is gitignored and generated at Vite build time; running `tsc --noEmit` *before* `vite build` fails on clean CI checkouts. Setting `"build": "vite build && tsc --noEmit"` resolved clean-checkout CI failures.
4. **Never Hardcode Dev Host Ports Without Overrides:** Mapping `5432:5432` in `docker-compose.dev.yml` collided with a pre-existing host PostgreSQL instance (`address already in use`). Using `"127.0.0.1:${POSTGRES_HOST_PORT:-5433}:5432"` prevented host-level startup failures while keeping container-to-container `db:5432` unchanged.
5. **Design Fork-Safe CI/CD from Day One:** Checking only `github.event_name` in GitHub Actions leaves protected workflows vulnerable to fork PR spoofing or untrusted code execution under `pull_request_target`. Omitting `actions/checkout` in `pr-policy`, inspecting full `refs/heads/*`, validating `base.repo.full_name`, and blocking fork modifications to `.github/` makes branch governance genuinely tamper-resistant.
6. **Keep CI Registers Synchronized with Refactoring:** Structural cleanups (`src/` removal, replacing fixtures with `seed_data.py`, splitting `backend/Dockerfile` and `frontend/Dockerfile`) quickly make static docs (`EPOS-CID-001`, `CHANGELOG.md`) stale unless updating the CI Register and Changelog is enforced as part of every PR Definition of Done.
