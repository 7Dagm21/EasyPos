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
│   └── workflows/ci.yml                   # GitHub Actions CI verification
├── docs/
│   ├── configuration-management/          # SCMP, CI Register, Audit reports
│   ├── design/                            # Software Architecture Document (SAD)
│   └── requirements/                      # Software Requirements Specification (SRS)
├── releases/
│   └── EPOS-BL-001/                       # Baseline 1 manifest location
├── src/
│   ├── backend/                           # Python/Django backend & database modules
│   ├── deploy/                            # Docker Compose & Nginx configurations
│   └── frontend/                          # React/TypeScript/Vite frontend client
├── tests/
│   ├── backend/                           # Backend unit & integration tests
│   └── frontend/                          # Frontend tests
├── .env.example                           # Sanitized environment variable template
├── .gitignore                             # Ignored build/cache/secret patterns
└── CHANGELOG.md                           # Controlled release & change history
```

## SCM Workflow & Conventions (`EPOS-SCMP-001`)

- **Branching:** `main` is the stable integration branch. Changes are developed on isolated `feature/*`, `fix/*`, or `hotfix/*` branches and integrated via Pull Requests.
- **Commit Messages:** Follow Conventional Commits (e.g., `feat(backend): ...`, `chore(config): ...`, `docs(repo): ...`) and reference relevant CI IDs (`EPOS-[CATEGORY]-[NNN]`) when applicable.
- **Change Control:** Formal changes to baselined CIs are submitted using `.github/ISSUE_TEMPLATE/change_request.md`.

## Local Setup & Verification

1. Copy `.env.example` to `.env` and set local development values (never commit `.env`).
2. Install backend dependencies if running full Django services:
   ```bash
   pip install -r src/backend/requirements.txt
   ```
3. Run backend unit tests with Python standard library `unittest` (or `pytest`):
   ```bash
   python3 -m unittest discover -s tests/backend -v
   ```
