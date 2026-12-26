---
name: easypos-devops
description: Comprehensive architecture and operational guide for EasyPOS multi-stage Dockerfiles, Docker Compose dev/prod stacks, Docker Secrets, Nginx reverse proxy, and GitHub Actions CI/CD & fork-safe branch protection.
---

# EasyPOS DevOps, Docker & CI/CD Skill

## 1. Container & Reverse-Proxy Architecture
```text
docker-compose.yml (Production)              docker-compose.dev.yml (Local Dev)
  nginx (:80)                                  frontend (:5173, Vite HMR + /api proxy)
    ├── /api/*, /admin/*, /static/ ─► backend    └── /api/* ─► backend (:8000, runserver)
    └── /* ─► frontend (:80, Nginx dist/)                      └── db (:5432, postgres:16)
  backend (:8000, Gunicorn + WhiteNoise)
    └── db (:5432, postgres:16)
```

### Multi-Stage Dockerfiles & Optimization Rules
- **`backend/Dockerfile`** (`base` → `builder` → `dev-builder` | `production`):
  - `builder` installs `gcc` + `libpq-dev` + `pipenv`, copies `Pipfile` + `Pipfile.lock` first, and runs `pipenv sync` into `/opt/venv` using BuildKit cache mounts (`/root/.cache/pip`, `/root/.cache/pipenv`); `dev-builder` adds `--dev` packages for `dev`.
  - `production` (default final stage) installs only runtime `libpq5`, copies `/opt/venv` from `builder`, runs `collectstatic --noinput`, drops privileges to non-root `appuser`, checks health via Python stdlib `urllib.request` (no `curl` bloat), and runs `migrate` + `gunicorn config.wsgi:application`.
- **`frontend/Dockerfile`** (`deps` → `dev` | `builder` → `production`):
  - `deps` copies `package.json` + `package-lock.json` first and runs `npm ci --no-audit --no-fund` with BuildKit cache mount `/root/.npm` for optimal layer + download caching.
  - `production` serves `/app/dist` on `nginx:1.27-alpine` with gzip enabled, 1-year immutable caching for `/assets/`, SPA fallback `try_files $uri $uri/ /index.html;`, and `wget` healthcheck.
- **`.dockerignore` discipline:** Keep `.git/`, `.venv/`, `node_modules/`, `dist/`, `tests/`, `.env*`, `staticfiles/`, `media/`, `Dockerfile`, and `.dockerignore` out of build contexts.

---

## 2. Docker Secrets & Environment Hygiene
- **Per-service env templates:** Store `backend/.env.example` and `frontend/.env.example` inside their respective directories; never store root `.env.example` or commit `.env` / `.env.*` files.
- **Production Secrets (`docker-compose.yml`):**
  - Mount file-backed secrets (`postgres_password`, `django_secret_key`, `email_host_password`, `cloudinary_url`) under `/run/secrets/*` and reference them via `POSTGRES_PASSWORD_FILE` and `DJANGO_SECRET_KEY_FILE`.
  - **Postgres `_FILE` invariant:** Never pass both `POSTGRES_PASSWORD` and `POSTGRES_PASSWORD_FILE` to `postgres:16-alpine` (its `file_env()` entrypoint exits with an error if both are set).
  - **Never commit `secrets/`:** `secrets/` is gitignored and must only be provisioned locally or on the host server at runtime.

---

## 3. GitHub Actions CI/CD & Fork-Safe Branch Protection
- **Reusable Composite Actions (`.github/actions/`):**
  - `setup-backend`: `actions/setup-python@v7` (`pip` cache on `backend/requirements.txt`) + `pip install`.
  - `setup-frontend`: `actions/setup-node@v7` (`npm` cache on `frontend/package-lock.json`) + `npm ci`.
  - `verify-pr-merge`: verifies `github.ref` matches `^refs/heads/(main|master|prod)$`, rejects `forced`/`deleted` pushes, and confirms `/commits/{sha}/pulls` contains a merged PR targeting that exact `base.ref` and repository.
- **Workflows (`.github/workflows/`):**
  - `ci.yml`: validates structure, Compose configs (`docker compose config --quiet`), backend checks/tests, and frontend `npm run build` on `main`, `master`, `prod`, `develop`.
  - `branch-policy.yml`:
    - `push-policy` runs `verify-pr-merge` on direct pushes to `main`, `master`, or `prod`.
    - `pr-policy` runs on `pull_request_target` **without** `actions/checkout` (preventing untrusted fork code execution), validates `base.repo.full_name == github.repository`, detects forks via `head.repo.fork == true || empty/mismatched head.repo.full_name`, blocks fork PRs from protected branch names (`main|master|prod`), and blocks fork modifications under `.github/`.
  - `deploy.yml`: enforces `refs/heads/main` or `refs/heads/prod` (even on `workflow_dispatch`), runs `verify-pr-merge` on `push`, verifies tests/builds, pushes `production` images to `ghcr.io` (`docker/setup-buildx-action@v4`, `docker/login-action@v4`, `docker/metadata-action@v6`, `docker/build-push-action@v7`), and deploys via SSH when `vars.DEPLOY_HOST` is set.
- **Security Rule:** Never interpolate untrusted `${{ github.event.* }}` values directly inside `run:` shell commands; always pass them via `env:` variables.

---

## 4. Verification Checklist
```bash
docker compose config --quiet
docker compose -f docker-compose.dev.yml config --quiet
```
Validate all `.github/**/*.yml` files with PyYAML and check every embedded `run` script with `bash -n`.
