# EasyPOS In-App Notification Component

In-app workspace alert component implemented in `backend/apps/notifications/` and `frontend/src/routes/dashboard/notifications/` (with header bell in `frontend/src/routes/-layout/notification-bell.tsx`).

> **Scope & Packaging Limitation:** Version 1 is **exclusively in-app** (no email, SMS, Celery, Redis, WebSockets, background workers, or external notification service). The component runs inside the existing EasyPOS Django backend deployment image and React frontend bundle; it is **not independently packaged or deployed**.

---

## 1. Component Responsibilities

- Persist workspace-scoped alerts for:
  - `low_stock`: a sale or downward stock adjustment moves a product from strictly above its `low_stock_threshold` to at or below it (`stock_before > threshold >= stock_after`).
  - `shift_variance`: a cashier closes a shift with a non-zero cash variance (`shift.variance != 0`).
- Fan out recipient rows only to **active Owners and Managers** of the affected workspace.
- Protect callers (checkout, stock adjustment, shift close) from notification publishing failures via a nested savepoint (`transaction.atomic()`).
- Enforce strict per-user, per-workspace read isolation and real-time role checks on every API call.
- Display a header bell with unread badge, quick dropdown panel, and paginated history page (`/dashboard/notifications`) exclusively for Owners and Managers.

---

## 2. Provided and Required Interfaces

### Provided Interfaces

- **Internal Python API:**
  `Notification.objects.publish(workspace, kind, key, title, message) -> Notification | None`
- **HTTP API (`/api/notifications/`):**
  - `GET /api/notifications/?unread=true&page=<n>` — Paginated (`20` per page), newest first.
  - `GET /api/notifications/unread-count/` — `{ "unread_count": <int> }`.
  - `POST /api/notifications/{recipient_id}/read/` — Idempotently marks the caller's recipient row read.
  - `POST /api/notifications/read-all/` — Marks all unread recipient rows for the caller and open workspace read (`{ "updated": <int> }`).
  - No create (`POST /api/notifications/`) or delete (`DELETE /api/notifications/{id}/`) endpoints.
- **UI Interfaces:**
  - Header `NotificationBell` (Owners & Managers only).
  - `/dashboard/notifications` history route with `All` / `Unread` filter, pagination, mark read, and mark all read.

### Required Interfaces

- `apps.accounts.models.Workspace` & `WorkspaceMembership` (recipient lookup and active workspace scoping).
- `apps.accounts.permissions.IsWorkspaceManager` & `get_user_workspace` (RBAC enforcement).
- Existing frontend `apiFetch`, `queryKeys`, `useAuth`, `profileQueryOptions`, and shadcn/ui components.

---

## 3. Event Generation & Idempotency

| Trigger | Location | Condition | Idempotency Key |
| :--- | :--- | :--- | :--- |
| Sale checkout | `StockMovementManager.record_sale` (after `bulk_create`) | `stock_before > threshold >= stock_after` | `low_stock:<movement_id>` |
| Stock adjustment | `StockMovementManager.adjust` (after `movement.save()`) | `stock_before > threshold >= stock_after` | `low_stock:<movement_id>` |
| Shift closing | `CashierShiftManager.close` (after `shift.save()`) | `shift.variance != 0` | `shift_variance:<shift_id>` |

Excluded paths (never generate alerts): initial stock, threshold edits, direct Django admin edits, failed/rolled-back checkouts, already-low stock moving lower, and zero-variance shift closes.

Titles are capped at `200` characters inside `publish()`.

---

## 4. Database Schema & Relationships

```mermaid
erDiagram
    WORKSPACE ||--o{ NOTIFICATION : "scopes"
    NOTIFICATION ||--o{ NOTIFICATION_RECIPIENT : "fans out to"
    USER ||--o{ NOTIFICATION_RECIPIENT : "receives"

    NOTIFICATION {
        bigint id PK
        bigint workspace_id FK
        varchar kind "low_stock | shift_variance"
        varchar key UK "idempotency key"
        varchar title "max 200 chars"
        text message
        timestamptz created_at
    }

    NOTIFICATION_RECIPIENT {
        bigint id PK
        bigint notification_id FK
        bigint user_id FK
        timestamptz read_at "nullable"
    }
```

- Unique constraint: `unique_notification_recipient (notification, user)`.
- Indexes: `notif_workspace_created_idx (workspace, -created_at)` and `notif_recipient_user_read_idx (user, read_at)`.

---

## 5. Workspace Security Rules

- Only active `owner` and `manager` memberships in the notification's workspace receive rows.
- Every endpoint requires `IsAuthenticated` (`401`) and `IsWorkspaceManager` (`403` for cashiers, deactivated members, or users demoted from manager to cashier).
- Querysets filter by `user=request.user` and `notification__workspace=get_user_workspace(request.user)`.
- `{id}` in `POST /api/notifications/{id}/read/` is the `NotificationRecipient` ID; accessing another user's or another workspace's ID returns `404`.
- Recipient lists and user IDs are never returned in API responses.
- Frontend query keys include the active `workspaceId` and `useSessionSync()` resets cached queries on store switch.

---

## 6. UML Component (Ball-and-Socket) Diagram

```mermaid
flowchart LR
    subgraph Frontend["EasyPOS Frontend (React + TS)"]
        Bell["NotificationBell"]
        Page["NotificationsPage"]
        Hooks["notifications/-queries & -api"]
        Bell --> Hooks
        Page --> Hooks
    end

    subgraph Backend["EasyPOS Backend (Django + DRF)"]
        Inv["Inventory Component\n(StockMovementManager)"]
        Rec["Reconciliation Component\n(CashierShiftManager)"]
        Notif["Notifications Component\n(apps.notifications)"]
        Acc["Accounts Component\n(WorkspaceMembership & RBAC)"]

        Inv -->|"requires: publish()"| Notif
        Rec -->|"requires: publish()"| Notif
        Notif -->|"requires: WorkspaceMembership,\nIsWorkspaceManager"| Acc
    end

    Hooks -->|"HTTP /api/notifications/"| Notif
```

---

## 7. Verification & Tests

- **Backend:** `backend/tests/test_notifications.py` (model publishing, duplicate keys, long titles, savepoint rollback, API auth/RBAC/isolation/pagination/read/read-all, inventory threshold crossing, excluded paths, checkout failure, reconciliation variance/zero-variance, and business success on publish failure).
- **Frontend:** `frontend/tests/notifications.test.tsx` and `frontend/tests/navigation.test.ts` (owner/manager bell visibility, cashier restrictions, unread & zero badges, mark read/mark all read, empty/error states, workspace-scoped query keys, route guards).
