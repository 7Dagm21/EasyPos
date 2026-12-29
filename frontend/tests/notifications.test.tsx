import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AuthContextValue } from "@/auth/AuthContext";
import type { AuthUser } from "@/auth/storage";
import { queryKeys } from "@/lib/query-keys";
import { NotificationBell } from "@/routes/-layout/notification-bell";
import { NotificationRow } from "@/routes/dashboard/notifications/-components/notification-row";
import {
  notificationsQueryOptions,
  unreadNotificationCountQueryOptions,
} from "@/routes/dashboard/notifications/-queries";
import type { NotificationItem } from "@/routes/dashboard/notifications/-type";

let mockAuth: AuthContextValue;

vi.mock("@/auth/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    onClick,
    className,
  }: {
    to: string;
    children: ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <a href={to} onClick={onClick} className={className}>
      {children}
    </a>
  ),
}));

const ownerUser: AuthUser = {
  id: 1,
  username: "owner",
  full_name: "Store Owner",
  role: "owner",
};

const managerUser: AuthUser = {
  id: 2,
  username: "manager",
  full_name: "Store Manager",
  role: "manager",
};

const cashierUser: AuthUser = {
  id: 3,
  username: "cashier",
  full_name: "Store Cashier",
  role: "cashier",
};

const sampleUnread: NotificationItem = {
  id: 10,
  kind: "low_stock",
  title: "Low stock: Coffee",
  message: "Coffee dropped from 10 to 4 units (threshold: 5).",
  created_at: "2026-12-29T10:00:00Z",
  read_at: null,
};

const sampleRead: NotificationItem = {
  id: 11,
  kind: "shift_variance",
  title: "Shift variance (short): cashier",
  message: "cashier closed a shift with -20.00 ETB variance.",
  created_at: "2026-12-29T09:00:00Z",
  read_at: "2026-12-29T09:05:00Z",
};

function makeAuth(user: AuthUser | null): AuthContextValue {
  return {
    session: user ? { access: "tok", refresh: "ref", user } : null,
    user,
    isAuthenticated: Boolean(user),
    logout: async () => undefined,
    updateSessionUser: () => undefined,
  };
}

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("NotificationBell", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("hidden for cashiers and triggers no notification API requests", () => {
    mockAuth = makeAuth(cashierUser);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<NotificationBell />, { wrapper: createWrapper(queryClient) });
    expect(container.innerHTML).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([ownerUser, managerUser])("shows unread badge for $role", async (user) => {
    mockAuth = makeAuth(user);
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/profile/")) {
        return Promise.resolve(jsonResponse({ ...user, workspace: { id: 1, name: "Main Store" } }));
      }
      if (url.includes("/notifications/unread-count/")) {
        return Promise.resolve(jsonResponse({ unread_count: 3 }));
      }
      return Promise.resolve(jsonResponse({ count: 0, results: [] }));
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<NotificationBell />, { wrapper: createWrapper(queryClient) });

    const badge = await screen.findByTestId("notification-badge");
    expect(badge.textContent).toBe("3");
  });

  test("hides unread badge when count is zero", async () => {
    mockAuth = makeAuth(ownerUser);
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/profile/")) {
        return Promise.resolve(jsonResponse({ ...ownerUser, workspace: { id: 1, name: "Main Store" } }));
      }
      if (url.includes("/notifications/unread-count/")) {
        return Promise.resolve(jsonResponse({ unread_count: 0 }));
      }
      return Promise.resolve(jsonResponse({ count: 0, results: [] }));
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<NotificationBell />, { wrapper: createWrapper(queryClient) });

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy(),
    );
    expect(screen.queryByTestId("notification-badge")).toBeNull();
  });

  test("scopes notification query keys by workspace ID to avoid stale cross-store data", () => {
    const storeA = notificationsQueryOptions({ page: 1 }, 1).queryKey;
    const storeB = notificationsQueryOptions({ page: 1 }, 2).queryKey;
    const countA = unreadNotificationCountQueryOptions(true, 1).queryKey;
    const countB = unreadNotificationCountQueryOptions(true, 2).queryKey;

    expect(storeA[0]).toBe(queryKeys.notifications[0]);
    expect(storeA).not.toEqual(storeB);
    expect(countA).not.toEqual(countB);
  });

  test("mark all read and individual read call API from the open bell panel", async () => {
    mockAuth = makeAuth(ownerUser);
    let unread = 2;
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/auth/profile/")) {
        return Promise.resolve(jsonResponse({ ...ownerUser, workspace: { id: 1, name: "Main Store" } }));
      }
      if (url.includes("/notifications/unread-count/")) {
        return Promise.resolve(jsonResponse({ unread_count: unread }));
      }
      if (url.includes("/notifications/10/read/") && init?.method === "POST") {
        unread = 1;
        return Promise.resolve(jsonResponse({ ...sampleUnread, read_at: "2026-12-29T10:10:00Z" }));
      }
      if (url.includes("/notifications/read-all/") && init?.method === "POST") {
        unread = 0;
        return Promise.resolve(jsonResponse({ updated: 1 }));
      }
      return Promise.resolve(jsonResponse({ count: 2, results: [sampleUnread, sampleRead] }));
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<NotificationBell />, { wrapper: createWrapper(queryClient) });

    const trigger = await screen.findByRole("button", { name: "Notifications (2 unread)" });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    await screen.findByText("Low stock: Coffee");
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Low stock: Coffee" as read' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/notifications/10/read/"),
        expect.objectContaining({ method: "POST" }),
      ),
    );

    const markAllBtn = await screen.findByRole("button", { name: "Mark all read" });
    fireEvent.click(markAllBtn);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/notifications/read-all/"),
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });

  test("handles empty and error states inside the bell panel", async () => {
    mockAuth = makeAuth(ownerUser);
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/profile/")) {
        return Promise.resolve(jsonResponse({ ...ownerUser, workspace: { id: 1, name: "Main Store" } }));
      }
      if (url.includes("/notifications/unread-count/")) {
        return Promise.resolve(jsonResponse({ unread_count: 0 }));
      }
      return Promise.resolve(jsonResponse({ count: 0, results: [] }));
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<NotificationBell />, { wrapper: createWrapper(queryClient) });

    const trigger = await screen.findByRole("button", { name: "Notifications" });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);
    await screen.findByText("No notifications yet.");

    cleanup();

    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/profile/")) {
        return Promise.resolve(jsonResponse({ ...ownerUser, workspace: { id: 1, name: "Main Store" } }));
      }
      if (url.includes("/notifications/unread-count/")) {
        return Promise.resolve(jsonResponse({ unread_count: 0 }));
      }
      return Promise.resolve(jsonResponse({ detail: "Server error" }, 500));
    });
    const errorClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<NotificationBell />, { wrapper: createWrapper(errorClient) });
    const trigger2 = await screen.findByRole("button", { name: "Notifications" });
    fireEvent.pointerDown(trigger2);
    fireEvent.click(trigger2);
    await screen.findByText("Couldn't load notifications.");
  });
});

describe("NotificationRow", () => {
  afterEach(cleanup);

  test("distinguishes read and unread notifications and triggers mark read", () => {
    const onMarkRead = vi.fn();
    render(
      <>
        <NotificationRow notification={sampleUnread} onMarkRead={onMarkRead} />
        <NotificationRow notification={sampleRead} onMarkRead={onMarkRead} />
      </>,
    );

    const articles = screen.getAllByRole("article");
    expect(articles[0].getAttribute("data-unread")).toBe("true");
    expect(articles[1].getAttribute("data-unread")).toBe("false");
    expect(screen.getByText("Read")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    expect(onMarkRead).toHaveBeenCalledWith(10);
  });
});
