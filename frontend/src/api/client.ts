import { queryOptions } from "@tanstack/react-query";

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

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, { ...init, headers });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string"
        ? payload.detail
        : `Request failed with status ${response.status}`;
    throw new ApiError(detail, response.status, payload);
  }

  return payload as T;
}

export interface HealthResponse {
  status: string;
  service: string;
}

export interface CheckoutItemInput {
  sku: string;
  quantity: number;
}

export interface CheckoutResponse {
  receipt_number: string;
  total: number;
  currency: string;
}

export function fetchHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/health/");
}

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: ["health"],
    queryFn: fetchHealth,
    staleTime: 30_000,
  });

export function submitCheckout(items: CheckoutItemInput[]): Promise<CheckoutResponse> {
  return apiFetch<CheckoutResponse>("/sales/checkout/", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
