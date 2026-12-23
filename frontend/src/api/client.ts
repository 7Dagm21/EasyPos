import { queryOptions } from "@tanstack/react-query";
import {
  clearStoredSession,
  getStoredSession,
  setStoredSession,
  type AuthSession,
  type AuthUser,
} from "@/auth/storage";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === "string" && record.detail.trim()) {
      return record.detail;
    }
    for (const [field, value] of Object.entries(record)) {
      if (Array.isArray(value) && value.length > 0 && typeof value[0] === "string") {
        return `${field}: ${value[0]}`;
      }
      if (typeof value === "string" && value.trim()) {
        return `${field}: ${value}`;
      }
    }
  }
  return `Request failed with status ${status}`;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json().catch(() => null);
  }
  return response.text().catch(() => null);
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const current = getStoredSession();
    if (!current?.refresh) {
      clearStoredSession();
      return null;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/jwt/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: current.refresh }),
      });

      if (!response.ok) {
        clearStoredSession();
        return null;
      }

      const data = (await response.json()) as { access?: string; refresh?: string };
      if (!data.access) {
        clearStoredSession();
        return null;
      }

      setStoredSession({
        ...current,
        access: data.access,
        refresh: data.refresh || current.refresh,
      });
      return data.access;
    } catch {
      clearStoredSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { skipAuth = false, _retry = false, ...init } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    const session = getStoredSession();
    if (session?.access && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${session.access}`);
    }
  }

  const response = await fetch(url, { ...init, headers });

  if (
    response.status === 401 &&
    !skipAuth &&
    !_retry &&
    !normalizedPath.startsWith("/auth/jwt/")
  ) {
    const refreshedAccess = await refreshAccessToken();
    if (refreshedAccess) {
      headers.set("Authorization", `Bearer ${refreshedAccess}`);
      return apiFetch<T>(normalizedPath, {
        ...init,
        headers,
        skipAuth,
        _retry: true,
      });
    }
  }

  const payload = await parseResponseBody(response);
  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload, response.status), response.status, payload);
  }

  return payload as T;
}

// --- DTOs ---

export interface HealthResponse {
  status: string;
  service: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface JwtPairResponse {
  access: string;
  refresh: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit_price: number;
  stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  updated_at: string;
}

export interface ProductCreateInput {
  sku: string;
  name: string;
  category: string;
  unit_price: number;
  stock: number;
  low_stock_threshold?: number;
}

export interface ProductPatchInput {
  name?: string;
  category?: string;
  unit_price?: number;
  stock?: number;
  low_stock_threshold?: number;
}

export type PaymentMethod = "cash" | "card" | "mobile";

export interface CheckoutItemInput {
  sku: string;
  quantity: number;
}

export interface CheckoutInput {
  items: CheckoutItemInput[];
  payment_method: PaymentMethod;
}

export interface SaleItem {
  sku: string;
  name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Sale {
  id: number;
  receipt_number: string;
  cashier_username: string;
  payment_method: PaymentMethod;
  total: number;
  currency: string;
  items: SaleItem[];
  created_at: string;
}

export interface ReconciliationSummary {
  date: string;
  sku_count: number;
  total_units: number;
  inventory_value: number;
  today_sales_count: number;
  today_revenue: number;
  low_stock_products: Product[];
  currency: string;
}

// --- API Functions & TanStack Query Options ---

export function fetchHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/health/", { skipAuth: true });
}

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: ["health"],
    queryFn: fetchHealth,
    staleTime: 30_000,
  });

export interface RegisterInput {
  full_name: string;
  username: string;
  email: string;
  password: string;
  password_confirm: string;
}

export interface RegisterResponse {
  message: string;
  user: AuthUser & { is_email_verified?: boolean };
}

export async function registerRequest(payload: RegisterInput): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/auth/register/", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export interface VerifyOtpInput {
  email: string;
  otp: string;
}

export interface OtpActionResponse {
  message: string;
  user?: AuthUser & { is_email_verified?: boolean };
}

export async function verifyOtpRequest(payload: VerifyOtpInput): Promise<OtpActionResponse> {
  return apiFetch<OtpActionResponse>("/auth/verify-otp/", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export async function resendOtpRequest(email: string): Promise<OtpActionResponse> {
  return apiFetch<OtpActionResponse>("/auth/resend-otp/", {
    method: "POST",
    body: JSON.stringify({ email }),
    skipAuth: true,
  });
}

export interface Workspace {
  id: number;
  name: string;
  description: string;
  owner_username: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceInput {
  name: string;
  description?: string;
}

export function fetchMyWorkspace(): Promise<Workspace> {
  return apiFetch<Workspace>("/auth/workspace/");
}

export function createWorkspaceRequest(payload: WorkspaceInput): Promise<Workspace> {
  return apiFetch<Workspace>("/auth/workspace/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateWorkspaceRequest(payload: WorkspaceInput): Promise<Workspace> {
  return apiFetch<Workspace>("/auth/workspace/", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export interface WorkspaceMember {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: "owner" | "manager" | "cashier";
  created_at: string;
}

export interface CreateWorkspaceMemberInput {
  username: string;
  email: string;
  full_name: string;
  password: string;
  role: "manager" | "cashier";
}

export async function fetchWorkspaceMembers(): Promise<WorkspaceMember[]> {
  const data = await apiFetch<{ members: WorkspaceMember[] }>("/auth/workspace/members/");
  return data.members;
}

export function createWorkspaceMemberRequest(
  payload: CreateWorkspaceMemberInput
): Promise<WorkspaceMember> {
  return apiFetch<WorkspaceMember>("/auth/workspace/members/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateWorkspaceMemberRoleRequest(
  memberId: number,
  role: "manager" | "cashier"
): Promise<WorkspaceMember> {
  return apiFetch<WorkspaceMember>(`/auth/workspace/members/${memberId}/`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function removeWorkspaceMemberRequest(memberId: number): Promise<void> {
  return apiFetch<void>(`/auth/workspace/members/${memberId}/`, {
    method: "DELETE",
  });
}

export interface UserProfileData {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: "owner" | "manager" | "cashier";
  is_email_verified: boolean;
  workspace: { id: number; name: string } | null;
}

export interface UpdateProfileInput {
  full_name?: string;
  email?: string;
}

export function fetchProfile(): Promise<UserProfileData> {
  return apiFetch<UserProfileData>("/auth/profile/");
}

export function updateProfileRequest(payload: UpdateProfileInput): Promise<UserProfileData> {
  return apiFetch<UserProfileData>("/auth/profile/", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
  new_password_confirm: string;
}

export function changePasswordRequest(payload: ChangePasswordInput): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/change-password/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function forgotPasswordRequest(email: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/forgot-password/", {
    method: "POST",
    body: JSON.stringify({ email }),
    skipAuth: true,
  });
}

export interface ResetPasswordInput {
  uid: string;
  token: string;
  new_password: string;
  new_password_confirm: string;
}

export function resetPasswordRequest(payload: ResetPasswordInput): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/reset-password/", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export function logoutRequest(refresh: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/logout/", {
    method: "POST",
    body: JSON.stringify({ refresh }),
    _retry: true,
  });
}

export async function loginRequest(credentials: LoginInput): Promise<AuthSession> {
  const tokens = await apiFetch<JwtPairResponse>("/auth/jwt/create/", {
    method: "POST",
    body: JSON.stringify(credentials),
    skipAuth: true,
  });
  const user = await apiFetch<AuthUser>("/auth/users/me/", {
    headers: { Authorization: `Bearer ${tokens.access}` },
    skipAuth: true,
  });
  return {
    access: tokens.access,
    refresh: tokens.refresh,
    user,
  };
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return apiFetch<AuthUser>("/auth/users/me/");
}

export const currentUserQueryOptions = () =>
  queryOptions({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentUser,
    staleTime: 60_000,
  });

export async function fetchProducts(search = ""): Promise<Product[]> {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const data = await apiFetch<{ products: Product[] }>(`/inventory/products/${query}`);
  return data.products;
}

export const productsQueryOptions = (search = "") =>
  queryOptions({
    queryKey: ["inventory", "products", { search: search.trim() }],
    queryFn: () => fetchProducts(search),
    staleTime: 15_000,
  });

export function createProduct(input: ProductCreateInput): Promise<Product> {
  return apiFetch<Product>("/inventory/products/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateProduct(sku: string, input: ProductPatchInput): Promise<Product> {
  return apiFetch<Product>(`/inventory/products/${encodeURIComponent(sku)}/`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function fetchSales(): Promise<Sale[]> {
  const data = await apiFetch<{ sales: Sale[] }>("/sales/");
  return data.sales;
}

export const salesQueryOptions = () =>
  queryOptions({
    queryKey: ["sales"],
    queryFn: fetchSales,
    staleTime: 15_000,
  });

export function submitCheckout(input: CheckoutInput): Promise<Sale> {
  return apiFetch<Sale>("/sales/checkout/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchReconciliationSummary(): Promise<ReconciliationSummary> {
  return apiFetch<ReconciliationSummary>("/reconciliation/summary/");
}

export const reconciliationSummaryQueryOptions = () =>
  queryOptions({
    queryKey: ["reconciliation", "summary"],
    queryFn: fetchReconciliationSummary,
    staleTime: 15_000,
  });
