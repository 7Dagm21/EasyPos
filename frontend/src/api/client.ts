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
  if (response.status === 204) {
    return null;
  }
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

export interface CategorySummary {
  id: number;
  name: string;
  slug: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  product_count: number;
  low_stock_count: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryInput {
  name: string;
  description?: string;
  is_active?: boolean;
}

export type StockStatus = "in_stock" | "low_stock" | "sold_out";
export type MovementType = "initial" | "receiving" | "restock" | "correction" | "sale";

export interface Product {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  category: CategorySummary;
  unit_price: number;
  stock: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  stock_status_label: string;
  is_active: boolean;
  updated_at: string;
}

export interface ProductCreateInput {
  sku: string;
  barcode?: string;
  name: string;
  category_id: number;
  unit_price: number;
  stock: number;
  low_stock_threshold?: number;
  is_active?: boolean;
}

export interface ProductPatchInput {
  barcode?: string;
  name?: string;
  category_id?: number;
  unit_price?: number;
  low_stock_threshold?: number;
  is_active?: boolean;
}

export interface ProductFilters {
  search?: string;
  category?: string;
  stockStatus?: StockStatus | "";
  includeInactive?: boolean;
}

export interface StockMovement {
  id: number;
  sku: string;
  product_name: string;
  movement_type: MovementType;
  quantity_delta: number;
  stock_before: number;
  stock_after: number;
  reason: string;
  reference: string;
  performed_by_username: string | null;
  created_at: string;
}

export interface StockMovementCreateInput {
  sku: string;
  movement_type: "receiving" | "restock" | "correction";
  quantity?: number;
  new_stock?: number;
  quantity_delta?: number;
  reason?: string;
  reference?: string;
}

export interface InventoryAlertsResponse {
  counts: {
    total_active: number;
    in_stock: number;
    low_stock: number;
    sold_out: number;
  };
  sold_out_products: Product[];
  low_stock_products: Product[];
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

export function fetchCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/inventory/categories/");
}

export const categoriesQueryOptions = () =>
  queryOptions({
    queryKey: ["inventory", "categories"],
    queryFn: fetchCategories,
    staleTime: 30_000,
  });

export function createCategory(input: CategoryInput): Promise<Category> {
  return apiFetch<Category>("/inventory/categories/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateCategory(id: number, input: Partial<CategoryInput>): Promise<Category> {
  return apiFetch<Category>(`/inventory/categories/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteCategory(id: number): Promise<null> {
  return apiFetch<null>(`/inventory/categories/${id}/`, {
    method: "DELETE",
  });
}

export function fetchProducts(filters: ProductFilters | string = {}): Promise<Product[]> {
  const normalized: ProductFilters =
    typeof filters === "string" ? { search: filters } : filters;
  const params = new URLSearchParams();
  if (normalized.search?.trim()) {
    params.set("search", normalized.search.trim());
  }
  if (normalized.category?.trim()) {
    params.set("category", normalized.category.trim());
  }
  if (normalized.stockStatus) {
    params.set("stock_status", normalized.stockStatus);
  }
  if (normalized.includeInactive) {
    params.set("include_inactive", "true");
  }
  const qs = params.toString();
  return apiFetch<Product[]>(`/inventory/products/${qs ? `?${qs}` : ""}`);
}

export const productsQueryOptions = (filters: ProductFilters | string = {}) => {
  const normalized: ProductFilters =
    typeof filters === "string" ? { search: filters } : filters;
  const keyFilters = {
    search: normalized.search?.trim() || "",
    category: normalized.category?.trim() || "",
    stockStatus: (normalized.stockStatus || "") as StockStatus | "",
    includeInactive: Boolean(normalized.includeInactive),
  };
  return queryOptions({
    queryKey: ["inventory", "products", keyFilters],
    queryFn: () => fetchProducts(keyFilters),
    staleTime: 15_000,
  });
};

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

export function archiveProduct(sku: string): Promise<null> {
  return apiFetch<null>(`/inventory/products/${encodeURIComponent(sku)}/`, {
    method: "DELETE",
  });
}

export interface StockMovementFilters {
  sku?: string;
  movementType?: MovementType | "";
}

export function fetchStockMovements(filters: StockMovementFilters = {}): Promise<StockMovement[]> {
  const params = new URLSearchParams();
  if (filters.sku?.trim()) {
    params.set("sku", filters.sku.trim().toUpperCase());
  }
  if (filters.movementType) {
    params.set("movement_type", filters.movementType);
  }
  const qs = params.toString();
  return apiFetch<StockMovement[]>(`/inventory/stock-movements/${qs ? `?${qs}` : ""}`);
}

export const stockMovementsQueryOptions = (filters: StockMovementFilters = {}) => {
  const keyFilters = {
    sku: filters.sku?.trim().toUpperCase() || "",
    movementType: (filters.movementType || "") as MovementType | "",
  };
  return queryOptions({
    queryKey: ["inventory", "movements", keyFilters],
    queryFn: () => fetchStockMovements(keyFilters),
    staleTime: 15_000,
  });
};

export function createStockMovement(input: StockMovementCreateInput): Promise<StockMovement> {
  return apiFetch<StockMovement>("/inventory/stock-movements/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchInventoryAlerts(): Promise<InventoryAlertsResponse> {
  return apiFetch<InventoryAlertsResponse>("/inventory/alerts/");
}

export const inventoryAlertsQueryOptions = () =>
  queryOptions({
    queryKey: ["inventory", "alerts"],
    queryFn: fetchInventoryAlerts,
    staleTime: 15_000,
  });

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
