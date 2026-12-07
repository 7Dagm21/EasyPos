# ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY

**Department of Software Engineering**  
**Course:** SWEG5103 – Software Configuration Management  

---

# Deliverable 2: Configuration Item (CI) Identification and Register

**Project:** EasyPOS – Retail Point-of-Sale System  
**Repository:** https://github.com/7Dagm21/EasyPos  

---

## Document Control Information

| Field | Value |
| :--- | :--- |
| **Document Title** | Deliverable 2: Configuration Item (CI) Identification and Register |
| **Document ID** | EPOS-CID-001 |
| **Version** | 1.0 |
| **Parent Document** | EPOS-SCMP-001 (EasyPOS Software Configuration Management Plan — *pending repository commit*) |
| **Department** | Software Engineering |
| **Course** | SWEG5103 |
| **Section & Group** | Section B, Group 3 |
| **Instructor** | Inst. Yimer Amdie |
| **Submission Date** | 12 November 2026 |
| **Baseline Reference** | EPOS-BL-001 (Planned Initial Baseline — *not yet approved or tagged*) |

### Group 3 Contributors and Roles

| Member Name | Student ID | Assigned Role & Responsibility |
| :--- | :--- | :--- |
| Dagmawit Yoseph | ETS 0358/15 | Project Manager and Configuration Manager |
| Dagmawit Alemayehu | ETS 0357/15 | Frontend and UI/UX Module Owner |
| Dagmawit Tibebu | ETS 0360/15 | Quality Assurance, Reviewer and Audit Lead |
| Eyosiyas Gezahegn | ETS 0507/15 | Backend and Database Module Owner |
| Yohannes Getachew | ETS 0390/15 | Release Responsible and DevOps Lead |

### Document Revision History

| Version | Date | Author | Summary of Changes |
| :--- | :--- | :--- | :--- |
| 1.0 | 12 November 2026 | Dagmawit Yoseph (Group 3) | Initial Deliverable 2 submission based on verified repository audit of `EasyPos` (`main` and `feature/deliverable-2-ci-register`). |

---

## 1. Introduction

Software Configuration Management (SCM) is the engineering discipline of systematically identifying, organizing, controlling, and auditing the artifacts produced throughout the software development lifecycle. In collaborative software projects, uncontrolled edits to source code, documentation, configuration files, or database definitions frequently cause integration defects, version mismatches, and traceability gaps. Effective SCM prevents these issues by establishing clear ownership, standardized naming and versioning rules, controlled change workflows, and verifiable baselines.

Configuration Item (CI) identification is the foundational activity of SCM. Before changes can be controlled, baselines frozen, or audits performed, the project team must explicitly define which artifacts are subject to configuration control, assign unique permanent identifiers to each artifact or logical artifact group, establish versioning rules, and record each item's current status and owner.

**EasyPOS** is a retail Point-of-Sale (POS) web application developed for the Software Configuration Management (SWEG5103) mini project. Based on the dependency manifests currently present in the repository (`src/backend/requirements.txt` and `src/frontend/package.json`) and the scaffolded module structure (`src/backend/apps/`), the planned system comprises a Django REST Framework backend with PostgreSQL support (covering `accounts`, `inventory`, `sales`, and `reconciliation` modules) and a React, TypeScript, and Vite frontend web client. At the time of this document's preparation, the repository contains the initialized directory hierarchy, dependency manifests, and a basic GitHub Actions directory-check workflow (`.github/workflows/ci.yml`), while most documentation, source code, database, testing, and deployment files exist as empty (`0`-byte) placeholders awaiting implementation.

---

## 2. Purpose and Scope

### 2.1 Purpose

The Configuration Item (CI) Register serves as the authoritative inventory of controlled artifacts for the EasyPOS project. Specifically, it is required to:

1. **Establish Visibility and Accountability:** Provide the project team, QA Reviewer, and instructor with an accurate record of every controlled artifact, its repository location, current version, lifecycle status, and responsible owner.
2. **Prevent Configuration Drift:** Distinguish populated artifacts from empty placeholders and prevent unverified files from being treated as completed or baselined deliverables.
3. **Support Traceability and Baselines:** Link individual artifacts to planned baselines (starting with `EPOS-BL-001`), Change Requests (CRs), and future release packages (`v1.0` and `v1.1`).
4. **Enable Audits:** Supply the reference checklist needed for future Physical Configuration Audits (PCA) and Functional Configuration Audits (FCA).

### 2.2 Scope

This register covers all technical, governance, configuration, and documentation artifacts currently present or planned within the EasyPOS GitHub repository (`https://github.com/7Dagm21/EasyPos`), organized across the following areas:

- **Requirements Artifacts:** `docs/requirements/`
- **Design and Architecture Artifacts:** `docs/design/`
- **Configuration Management, Release, and Project Documentation:** `docs/configuration-management/`, `releases/`, `README.md`, `CHANGELOG.md`
- **Backend Source Code and Database Resources:** `src/backend/` (`manage.py`, `requirements.txt`, `config/`, `apps/`, `database/`)
- **Frontend Source Code:** `src/frontend/` (`index.html`, `package.json`, `tsconfig.json`, `public/`, `src/`)
- **Testing Resources:** `tests/backend/` and `tests/frontend/`
- **Deployment, CI/CD, and Environment Configuration:** `src/deploy/`, `.github/`, `.env.example`, `.gitignore`

**Explicit Exclusions:** The following items are excluded from CI registration because they are generated artifacts, local developer environment files, or structural repository markers:

- Version control internals (`.git/`)
- Installed dependency directories (`node_modules/`, Python virtual environments such as `venv/` or `.venv/`)
- Compiler, build, and runtime caches (`__pycache__/`, `dist/`, `build/`, `.pytest_cache/`)
- IDE and editor workspace settings (`.vscode/`, `.idea/`)
- Local runtime secrets and environment files (`.env`, as opposed to the sanitized `.env.example` template which *is* a CI)
- Empty directory-tracking marker files (`.gitkeep`)

> **Repository Observation:** As of this audit, `.gitignore` is a `0`-byte empty file. Populating `.gitignore` is necessary before active development commits to ensure the excluded patterns above are never accidentally tracked by Git.

---

## 3. Configuration Item Identification Standards

### 3.1 Definition of a Configuration Item

In alignment with standard SCM practice (IEEE Std 828) and the project's planned Software Configuration Management Plan (`EPOS-SCMP-001`), a **Configuration Item (CI)** is any software work product—or logically cohesive aggregation of related files—that is designated for formal configuration management, assigned a unique identifier, tracked by version and status, and controlled against unauthorized modification.

> **Parent Plan Note:** Because `EPOS-SCMP-001` has not yet been committed to `docs/configuration-management/` in the repository, the identification, naming, and versioning rules documented herein are aligned with the SWEG5103 assignment specification and standard SCM conventions. Any project-specific variations defined in the finalized `EPOS-SCMP-001` must be cross-checked and confirmed by the Configuration Manager once `EPOS-SCMP-001` is committed.

### 3.2 CI Selection Criteria

Artifacts in EasyPOS are selected as CIs when they meet one or more of the following criteria:

1. **Delivery or Governance Value:** The artifact is a required project deliverable, architectural specification, or SCM record (e.g., SRS, SAD, SCMP, CI Register, Baseline Manifest).
2. **Functional Ownership:** The artifact encapsulates a cohesive technical module owned by a specific team member (e.g., Backend REST API, Frontend Client, Database Schema).
3. **Change Sensitivity:** Uncontrolled changes to the artifact could break builds, deployments, security boundaries, or test execution (e.g., `requirements.txt`, `package.json`, `ci.yml`, `docker-compose.yml`, `.env.example`).
4. **Traceability and Audit Need:** The artifact must be verified during baseline formation, release packaging, or configuration audits (e.g., `tests/`, `CHANGELOG.md`, `README.md`).

### 3.3 Granularity and Identification Approach

Assigning a separate CI identifier to every individual source file in a web application creates excessive administrative overhead without improving control. Conversely, grouping the entire repository under a single CI obscures ownership and status. EasyPOS therefore applies a **logical module-level grouping strategy**:

- **Standalone Governance and Configuration Artifacts:** Key specifications, SCM documents, templates, and infrastructure definitions receive dedicated CI IDs (e.g., SRS, SAD, SCMP, CI Register, CI workflow, `.env.example`).
- **Module-Level Technical Aggregations:** Related source files, database migration/seed scripts, and test suites that share a single module owner, technology stack, and lifecycle are grouped under a unified parent CI (e.g., `src/backend/` excluding `database/` under `EPOS-SRC-001`; `src/frontend/` under `EPOS-SRC-002`; `src/backend/database/` under `EPOS-DBS-001`; `tests/` under `EPOS-TST-001`).

---

## 4. CI Naming Conventions

Every Configuration Item in EasyPOS is assigned a unique, permanent identifier using the following standardized format:

```text
EPOS-[CATEGORY]-[NUMBER]
```

Where:

- **`EPOS`** is the fixed project prefix for EasyPOS.
- **`[CATEGORY]`** is a standardized three-letter uppercase code denoting the artifact's domain.
- **`[NUMBER]`** is a zero-padded three-digit sequential number (`001`, `002`, `003`, ...) unique within its category.

### 4.1 Category Code Definitions

| Category Code | Category Name | Description of Covered Artifacts |
| :--- | :--- | :--- |
| **`REQ`** | Requirements | Software Requirements Specification (SRS) and functional/non-functional requirement baselines. |
| **`DSG`** | Design | Software Architecture Document (SAD), UI/UX wireframes or mockups, ER diagrams, and sequence diagrams. |
| **`SRC`** | Source Code | Application source code, module packages, entry points, and dependency manifests for backend and frontend services. |
| **`DBS`** | Database | Database schema definitions, ORM migrations, seed scripts, and structured data files. |
| **`TST`** | Testing | Master test plans, backend/frontend automated test suites, and test verification scripts. |
| **`CFG`** | Configuration | Deployment manifests (Docker, Nginx), CI/CD workflows, environment templates, `.gitignore`, and issue/CR templates. |
| **`DOC`** | Documentation | Project governance, SCM plans, CI registers, user/setup manuals (`README.md`), changelogs, baseline manifests, and audit reports. |

### 4.2 Identifier Governance Rules

1. **Permanence:** Once assigned, a CI identifier is never reassigned or recycled, even if the corresponding artifact becomes `Superseded` or `Retired`.
2. **Uniqueness:** No two CIs may share the same `EPOS-[CATEGORY]-[NUMBER]` identifier.
3. **Traceability:** Commit messages, Pull Requests, Change Requests, Baseline Manifests, and Audit Reports should reference the relevant CI ID(s) to maintain end-to-end traceability.

---

## 5. Versioning Conventions

EasyPOS distinguishes between documentation artifacts and technical/software artifacts when recording version numbers in the CI Register.

### 5.1 Documentation Versioning (`MAJOR.MINOR`)

Documentation CIs (categories **`REQ`**, **`DSG`**, and **`DOC`**) use a two-part `MAJOR.MINOR` scheme:

- **`0.x` (Pre-Approval / Initial Development):**
  - `0.1` denotes an initial placeholder or early unpopulated artifact awaiting substantive authoring.
  - `0.2` through `0.9` denote iterative internal drafts prior to formal review and baseline approval.
- **`1.0` (First Complete / Submission Version):** Assigned when the full document is authored for formal review or submission (such as this Deliverable 2 document `EPOS-CID-001` at `v1.0`). Formal approval promotes the CI's status to `Approved/Baselined`.
- **`MAJOR` Increment (`2.0`, `3.0`, ...):** Significant structural overhauls, re-baselining, or major scope changes approved via Change Request.
- **`MINOR` Increment (`1.1`, `1.2`, ...):** Approved incremental additions, clarifications, or corrections that preserve the overall document structure.

### 5.2 Software and Technical Artifact Versioning (`MAJOR.MINOR.PATCH`)

Technical CIs—including application source code, database resources, test suites, and technical configurations (categories **`SRC`**, **`DBS`**, **`TST`**, and **`CFG`**)—follow Semantic Versioning (`MAJOR.MINOR.PATCH`):

- **`0.1.0` (Initial Development / Scaffolding):** Indicates pre-release development, empty scaffolding, or initial configuration setup before a working baseline or release exists.
- **`0.x.y` (Pre-Release Feature Development):** Tracks incremental feature modules and internal bug fixes prior to Release `v1.0.0`.
- **`1.0.0` (Initial Working Release):** Assigned to the first verified, integrated release fulfilling core functional requirements.
- **`MAJOR` Increment:** Incompatible architectural, API, or schema changes.
- **`MINOR` Increment:** Backward-compatible functional additions (e.g., Release `v1.1.0` incorporating approved Change Requests).
- **`PATCH` Increment:** Backward-compatible defect fixes or minor configuration corrections.

### 5.3 Initial Development Version Recording and Git Tag Clarification

1. **Placeholder and Scaffold Recording:** In this register, `0`-byte placeholder documentation files are recorded at version `0.1`, and `0`-byte or scaffolded technical modules are recorded at `0.1.0`. Where a file contains partial initial configuration (such as `.github/workflows/ci.yml`, `src/backend/requirements.txt`, or `src/frontend/package.json`), its CI reflects `In Development` status at `0.1.0`.
2. **Manifest Version Discrepancy Note:** Inspection of `src/frontend/package.json` shows `"version": "1.0.0"` inside the JSON file. That value is a default package initialization field rather than a completed software release; because `index.html`, `App.tsx`, `main.tsx`, and all files under `src/frontend/src/` are `0` bytes, `EPOS-SRC-002` is accurately tracked in this register at version `0.1.0` (`In Development`).
3. **Register Versions vs. Git Tags:** **The version numbers listed in the Master CI Register are controlled SCM tracking versions, NOT existing Git tags.** Inspection of the repository via `git tag -l` confirms that **zero Git tags currently exist** in the repository. Git tags (such as baseline tags or release tags `v1.0` / `v1.1`) will only be created after formal verification and approval.

---

## 6. Configuration Item Status Definitions

Every CI in the register is assigned exactly one lifecycle status based on verified evidence in the repository:

| Status | Definition | Entry / Verification Criteria |
| :--- | :--- | :--- |
| **Planned** | The CI has been identified as required for the project, either not yet created in the repository or present only as an empty (`0`-byte) placeholder file or `.gitkeep` directory marker. | File is missing from the repository or has a verified size of `0` bytes with no authored content. |
| **In Development** | The CI is actively being authored, coded, or configured by its assigned owner. Partial content or initial configuration manifests exist, but the item is not yet complete or formally reviewed. | Non-empty initial content exists in the repository (e.g., dependency manifests, workflow YAML, or draft documentation), or the deliverable is currently being prepared on a feature branch. |
| **Under Review** | The CI owner has completed the draft or implementation and submitted it (e.g., via Pull Request) to the QA/Reviewer Lead and/or Configuration Manager for inspection, testing, and verification. | Complete draft/code submitted in an open Pull Request or review package awaiting QA/CCB sign-off. |
| **Approved/Baselined** | The CI has passed formal review and verification, received Configuration Manager/CCB approval, and is locked into an official baseline. Subsequent edits require a Change Request (CR). | Documented review approval, merged state on the protected baseline branch, and/or verified baseline manifest and Git tag. |
| **Superseded** | The CI has been replaced by a newer approved version or successor artifact while remaining preserved in repository history for traceability. | New approved CI version exists and references or replaces the prior version. |
| **Retired** | The CI is permanently decommissioned from active project use and no longer maintained or deployed, though retained in version history for auditability. | Formal retirement decision recorded in a Change Request or baseline/audit record. |

---

## 7. Master Configuration Item Register

### 7.1 Repository Audit Summary (Basis for Register)

Before assigning CI statuses, the entire `EasyPos` repository was inspected across `main` and `feature/deliverable-2-ci-register`:

- **Git Branches Observed:** `main`, `feature/deliverable-2-ci-register` (`remotes/origin/main` also present). Note: A `develop` branch is referenced in `.github/workflows/ci.yml` but does not currently exist in Git.
- **Git Commits Observed:** 2 commits on `main` (`94cbfc7` – *Initialize EasyPos folder structure and baseline placeholders*; `cd5a1dc` – *complete EasyPos modules*).
- **Git Tags Observed:** None (`0` tags).
- **Files with Existing Content (3 files):**
  1. `.github/workflows/ci.yml` (`449` bytes, 21 lines) — Verifies existence of `docs`, `src`, `tests`, and `releases` directories on `push`/`pull_request` to `main` and `develop`.
  2. `src/backend/requirements.txt` (`217` bytes, 9 lines) — Specifies pinned Python dependencies (`Django==5.1.3`, `djangorestframework==3.15.2`, `djangorestframework-simplejwt==5.3.1`, `django-cors-headers==4.6.0`, `psycopg2-binary==2.9.10`, `python-dotenv==1.0.1`, `drf-spectacular==0.27.2`, `pytest==8.3.3`, `pytest-django==4.9.0`).
  3. `src/frontend/package.json` (`623` bytes, 27 lines) — Defines scripts (`dev`, `build`, `preview`, `test`, `lint`) and React 18 / TypeScript 5 / Vite 5 / Axios / Jest dependencies.
- **Empty (`0`-byte) Placeholder Files:** All remaining repository files—including `README.md`, `CHANGELOG.md`, `.env.example`, `.gitignore`, `.github/ISSUE_TEMPLATE/change_request.md`, `docs/requirements/SRS.md`, `docs/design/SAD.md`, `releases/EPOS-BL-001/baseline_manifest.md`, `src/backend/manage.py`, `src/deploy/docker-compose.yml`, `src/deploy/nginx.conf`, `src/frontend/index.html`, `src/frontend/tsconfig.json`, `src/frontend/src/App.tsx`, `src/frontend/src/main.tsx`, `tests/backend/test_placeholder.py`, `tests/frontend/placeholder.test.tsx`, and all `.gitkeep` markers—are currently `0` bytes.
- **Missing Expected Documents:** No SCMP file (`EPOS-SCMP-001`) or UI mockup/ERD files currently exist in `docs/`.

### 7.2 Master Configuration Item Table

Table 1 presents the Master Configuration Item Register for EasyPOS, covering every major artifact currently scaffolded or planned in the repository.

| CI ID | CI Name | Repository Location | Version | Owner | Category | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **EPOS-REQ-001** | Software Requirements Specification (SRS) | `docs/requirements/SRS.md` | 0.1 | Dagmawit Yoseph | REQ | Planned |
| **EPOS-DSG-001** | Software Architecture Document (SAD) | `docs/design/SAD.md` | 0.1 | Dagmawit Alemayehu | DSG | Planned |
| **EPOS-SRC-001** | Backend REST API & Business Logic Modules (`accounts`, `inventory`, `sales`, `reconciliation`, `config`, `manage.py`, `requirements.txt`) | `src/backend/` *(excluding `src/backend/database/`)* | 0.1.0 | Eyosiyas Gezahegn | SRC | In Development |
| **EPOS-SRC-002** | Frontend Web Client Application (React / TypeScript / Vite: `index.html`, `package.json`, `tsconfig.json`, `public/`, `src/`) | `src/frontend/` | 0.1.0 | Dagmawit Alemayehu | SRC | In Development |
| **EPOS-DBS-001** | Database Schema, Migrations & Seed Data | `src/backend/database/` (`migrations/`, `seeds/`) | 0.1.0 | Eyosiyas Gezahegn | DBS | Planned |
| **EPOS-TST-001** | Automated Test Suites (Backend & Frontend Placeholders) | `tests/` (`tests/backend/test_placeholder.py`, `tests/frontend/placeholder.test.tsx`) | 0.1.0 | Dagmawit Tibebu | TST | Planned |
| **EPOS-CFG-001** | Deployment Configuration (Docker Compose & Nginx) | `src/deploy/` (`docker-compose.yml`, `nginx.conf`) | 0.1.0 | Yohannes Getachew | CFG | Planned |
| **EPOS-CFG-002** | GitHub Actions CI Verification Workflow | `.github/workflows/ci.yml` | 0.1.0 | Yohannes Getachew | CFG | In Development |
| **EPOS-CFG-003** | Environment Configuration Template | `.env.example` | 0.1.0 | Yohannes Getachew | CFG | Planned |
| **EPOS-CFG-004** | Git Ignore Rules | `.gitignore` | 0.1.0 | Yohannes Getachew | CFG | Planned |
| **EPOS-CFG-005** | Change Request Issue Template | `.github/ISSUE_TEMPLATE/change_request.md` | 0.1.0 | Dagmawit Yoseph | CFG | Planned |
| **EPOS-DOC-001** | Project README & Setup Documentation | `README.md` | 0.1 | Yohannes Getachew | DOC | Planned |
| **EPOS-DOC-002** | Software Configuration Management Plan (SCMP) | `docs/configuration-management/` *(planned `EPOS-SCMP-001`; not yet in repository)* | 0.1 | Dagmawit Yoseph | DOC | Planned |
| **EPOS-DOC-003** | Configuration Item (CI) Identification and Register (`EPOS-CID-001`) | `docs/configuration-management/EPOS-CID-001.md`, `docs/configuration-management/EPOS-CID-001.docx` | 1.0 | Dagmawit Yoseph | DOC | In Development |
| **EPOS-DOC-004** | Project Changelog | `CHANGELOG.md` | 0.1 | Yohannes Getachew | DOC | Planned |
| **EPOS-DOC-005** | Initial Baseline Manifest (`EPOS-BL-001`) | `releases/EPOS-BL-001/baseline_manifest.md` | 0.1 | Dagmawit Yoseph | DOC | Planned |

#### Notes on Register Entries

1. **`EPOS-SRC-001` and `EPOS-SRC-002` (`In Development`):** Marked `In Development` solely because `src/backend/requirements.txt` and `src/frontend/package.json` contain concrete dependency and script definitions alongside scaffolded module folders. Application code (`manage.py`, `App.tsx`, `main.tsx`, `index.html`, `tsconfig.json`, and module subdirectories) has not yet been implemented.
2. **`EPOS-CFG-002` (`In Development`):** `.github/workflows/ci.yml` contains an active directory-verification workflow, but automated build, lint, and test execution steps are not yet implemented.
3. **`EPOS-DOC-003` (`In Development` at `v1.0`):** Represents the Deliverable 2 submission prepared on `feature/deliverable-2-ci-register`. It will transition to `Under Review` upon Pull Request submission and `Approved/Baselined` only after QA verification by Dagmawit Tibebu, merge to `main`, and baseline confirmation.
4. **All `Planned` Items:** Exist either as `0`-byte empty placeholder files/directories or are not yet present in the repository (`EPOS-DOC-002`). None are marked `Approved/Baselined` because no formal review approvals, completed baselines, or Git tags exist.

### 7.3 Additional Planned Configuration Items (Future Deliverables)

In addition to the artifacts already represented in the repository directory tree, the SWEG5103 project roadmap requires the following future Configuration Items, which are not yet created in the repository:

| Planned CI ID | Planned CI Name | Target Repository Location | Planned Version | Planned Owner | Category | Current Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **EPOS-DSG-002** | UI Mockups & Database/Sequence Diagrams | `docs/design/` *(not yet created)* | 0.1 | Dagmawit Alemayehu *(UI/UX)* / Eyosiyas Gezahegn *(ERD)* | DSG | Planned |
| **EPOS-TST-002** | Master Test Plan & QA Verification Checklists | `tests/` or `docs/` *(not yet created)* | 0.1 | Dagmawit Tibebu | TST | Planned |
| **EPOS-DOC-006** | Configuration Audit Report (PCA & FCA) | `docs/configuration-management/` *(not yet created)* | 0.1 | Dagmawit Tibebu | DOC | Planned |
| **EPOS-DOC-007** | Baseline 2 Manifest & Release Notes (`v1.0`, `v1.1`) | `releases/` *(not yet created)* | 0.1 | Yohannes Getachew / Dagmawit Yoseph | DOC | Planned |

---

## 8. Configuration Item Ownership and Responsibilities

Each CI is assigned to a single primary owner from Group 3 who is accountable for its creation, maintenance, version integrity, and readiness for review:

### 8.1 Dagmawit Yoseph (`ETS 0358/15`) — Project Manager and Configuration Manager

- **Assigned CIs:** `EPOS-REQ-001`, `EPOS-CFG-005`, `EPOS-DOC-002`, `EPOS-DOC-003`, `EPOS-DOC-005`.
- **Responsibilities:**
  - Maintains the authoritative CI Register (`EPOS-CID-001`), SCMP (`EPOS-SCMP-001`), and Baseline Manifests (`EPOS-BL-001`).
  - Oversees the Change Request workflow and manages `.github/ISSUE_TEMPLATE/change_request.md`.
  - Coordinates requirements authoring (`docs/requirements/SRS.md`) with stakeholders and team members.
  - Chairs Change Control Board (CCB) evaluations, authorizes baseline creation, and ensures all team members follow naming, versioning, and branching rules.

### 8.2 Dagmawit Alemayehu (`ETS 0357/15`) — Frontend and UI/UX Module Owner

- **Assigned CIs:** `EPOS-DSG-001`, `EPOS-SRC-002` *(and planned UI/UX mockups `EPOS-DSG-002`)*.
- **Responsibilities:**
  - Authors and maintains the Software Architecture Document (`docs/design/SAD.md`), coordinating backend architecture sections with the Backend Module Owner.
  - Designs UI/UX layouts and implements the React/TypeScript/Vite frontend client under `src/frontend/` (login/authentication views, service/module dashboard, core POS workflow UI, API client, state context, and styles).
  - Maintains `src/frontend/package.json` dependencies and coordinates frontend version updates and Pull Requests.

### 8.3 Eyosiyas Gezahegn (`ETS 0507/15`) — Backend and Database Module Owner

- **Assigned CIs:** `EPOS-SRC-001`, `EPOS-DBS-001`.
- **Responsibilities:**
  - Implements and maintains the Django REST Framework backend services under `src/backend/` (`manage.py`, `config/`, and apps `accounts`, `inventory`, `sales`, and `reconciliation`).
  - Maintains `src/backend/requirements.txt` and API schema specifications.
  - Designs and controls all database artifacts under `src/backend/database/`, including schema definitions, migrations, and seed data scripts.
  - Evaluates technical impact for Change Requests affecting backend APIs or data models.

### 8.4 Dagmawit Tibebu (`ETS 0360/15`) — Quality Assurance, Reviewer and Audit Lead

- **Assigned CIs:** `EPOS-TST-001` *(and planned QA/Audit artifacts `EPOS-TST-002`, `EPOS-DOC-006`)*.
- **Responsibilities:**
  - Authors and maintains backend (`pytest`) and frontend (`Jest`) test suites under `tests/backend/` and `tests/frontend/`.
  - Reviews Pull Requests and verifies that deliverables meet functional, documentation, and SCM quality criteria before CIs transition from `Under Review` to `Approved/Baselined`.
  - Leads the Physical Configuration Audit (PCA) and Functional Configuration Audit (FCA) to confirm repository contents, CI names, versions, and Change Request implementations match the register.

### 8.5 Yohannes Getachew (`ETS 0390/15`) — Release Responsible and DevOps Lead

- **Assigned CIs:** `EPOS-CFG-001`, `EPOS-CFG-002`, `EPOS-CFG-003`, `EPOS-CFG-004`, `EPOS-DOC-001`, `EPOS-DOC-004`.
- **Responsibilities:**
  - Configures and maintains deployment infrastructure (`src/deploy/docker-compose.yml`, `src/deploy/nginx.conf`), environment variable templates (`.env.example`), and repository ignore policies (`.gitignore`).
  - Develops and expands the GitHub Actions CI pipeline (`.github/workflows/ci.yml`) to automate directory checks, linting, builds, and tests.
  - Maintains installation/usage documentation (`README.md`) and release history (`CHANGELOG.md`).
  - Packages approved releases (`v1.0`, `v1.1`), manages release notes, and applies approved baseline and release tags in Git.

---

## 9. Baseline Membership and Traceability

### 9.1 Relationship Between Configuration Items and Baselines

A **baseline** is a formally reviewed, approved, and immutable snapshot of a specific set of Configuration Items at a defined project milestone. While individual CIs evolve on feature branches during active development, a baseline establishes a stable, reproducible reference point. Once a CI is incorporated into an approved baseline, it may not be modified directly; any subsequent change must pass through formal change control and result in an incremented version.

### 9.2 Initial Baseline (`EPOS-BL-001`) and Candidate Configuration Items

The EasyPOS repository already includes the directory `releases/EPOS-BL-001/` and placeholder file `releases/EPOS-BL-001/baseline_manifest.md`. This aligns with Deliverable 5 (**Baseline 1**: repository setup + initial documents + CI list).

**Current Status of `EPOS-BL-001`:** **`EPOS-BL-001` is NOT currently approved, populated, or tagged.** Repository verification confirms:
- `releases/EPOS-BL-001/baseline_manifest.md` is `0` bytes.
- Core baseline documents (`docs/requirements/SRS.md`, `docs/design/SAD.md`, `README.md`, `CHANGELOG.md`, and `EPOS-SCMP-001`) are either `0`-byte placeholders or not yet committed.
- No Git tags exist in the repository (`git tag -l` returns empty).

When the team completes the initial documentation and repository configuration phase, the following CIs are **candidates for inclusion in `EPOS-BL-001`**:

| Candidate CI ID | Candidate Artifact | Required Condition Before Baseline Approval |
| :--- | :--- | :--- |
| `EPOS-DOC-001` | `README.md` | Populated with project overview and setup instructions; reviewed. |
| `EPOS-DOC-002` | SCMP (`EPOS-SCMP-001`) | Committed to `docs/configuration-management/`; reviewed and approved. |
| `EPOS-DOC-003` | CI Register (`EPOS-CID-001`) | Reviewed by QA Lead, updated if needed after SCMP alignment, and merged to `main`. |
| `EPOS-DOC-004` | `CHANGELOG.md` | Initialized with baseline entry; reviewed. |
| `EPOS-DOC-005` | `releases/EPOS-BL-001/baseline_manifest.md` | Populated with exact baseline CI versions and commit hash. |
| `EPOS-REQ-001` | `docs/requirements/SRS.md` | Core functional and non-functional requirements authored and reviewed. |
| `EPOS-DSG-001` | `docs/design/SAD.md` | Initial architecture and UI/UX design documented and reviewed. |
| `EPOS-CFG-002` | `.github/workflows/ci.yml` | Verified passing on `main` (and `develop` once created). |
| `EPOS-CFG-003` | `.env.example` | Populated with sanitized environment variable keys. |
| `EPOS-CFG-004` | `.gitignore` | Populated with Python, Node/Vite, OS, and `.env` exclusions. |
| `EPOS-CFG-005` | `.github/ISSUE_TEMPLATE/change_request.md` | Populated with standardized Change Request template fields. |

Application implementation CIs (`EPOS-SRC-001`, `EPOS-SRC-002`, `EPOS-DBS-001`, `EPOS-TST-001`, `EPOS-CFG-001`) have their initial directory scaffolds established prior to Baseline 1, and their working implementations will form the primary scope of **Baseline 2** (working prototype + Change Request fixes).

### 9.3 Future Change Tracking and Traceability Mechanism

Once CIs are committed and baselined, future changes will be tracked through the following controlled workflow:

1. **Branching Isolation:** Direct commits to `main` (and `develop` once created) should be restricted. All changes are developed on dedicated `feature/*` branches (e.g., `feature/deliverable-2-ci-register`) or fix branches.
2. **Change Requests (CRs):** Any modification affecting a baselined CI requires a formal Change Request logged via `.github/ISSUE_TEMPLATE/change_request.md` (once populated), specifying the affected CI ID(s), justification, impact assessment, and CCB approval status.
3. **Pull Requests and QA Review:** Changes are integrated via GitHub Pull Requests referencing the corresponding CR/issue and CI IDs, passing CI checks (`.github/workflows/ci.yml`) and receiving review sign-off from the QA/Reviewer Lead (Dagmawit Tibebu) and relevant Module Owner.
4. **Register, Changelog, and Tag Synchronization:** Upon approval and merge, the Configuration Manager updates the CI's version and status in `EPOS-CID-001`, the Release Responsible records the change in `CHANGELOG.md`, and verified baseline/release milestones are recorded in `baseline_manifest.md` and tagged in Git.

---

## 10. Conclusion

This Deliverable 2 document (`EPOS-CID-001`) establishes a rigorous, accurate Configuration Item Identification framework and Master CI Register for the EasyPOS Retail Point-of-Sale System. By inspecting the actual repository state rather than assuming placeholder files are complete, the register provides an honest baseline inventory: it distinguishes the three partially populated configuration/manifest files (`ci.yml`, `requirements.txt`, `package.json`) and this Deliverable 2 document from the remaining `0`-byte placeholders and uncommitted governance files.

With standardized `EPOS-[CATEGORY]-[NUMBER]` naming, dual-track `MAJOR.MINOR` and `MAJOR.MINOR.PATCH` versioning, clear six-state lifecycle definitions, and unambiguous ownership across all five Group 3 members, EasyPOS now has the control foundation needed to populate its initial specifications, establish Baseline `EPOS-BL-001`, manage Change Requests, and pass future Physical and Functional Configuration Audits without configuration confusion.
