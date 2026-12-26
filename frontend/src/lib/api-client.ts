import { clearStoredSession, getStoredSession, setStoredSession } from "@/auth/storage";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

const UNREACHABLE = "Can't reach the server. Check your connection and try again.";

export class ApiError extends Error {
  /** 0 when the server could not be reached. */
  status: number;
  data: unknown;
  /** First message for each field the server rejected. */
  fieldErrors: Record<string, string>;

  constructor(status: number, data?: unknown) {
    const { message, fieldErrors } = readErrors(data);
    super(status === 0 ? UNREACHABLE : (message ?? `Request failed with status ${status}`));
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.fieldErrors = fieldErrors;
  }
}

function firstMessage(value: unknown): string | undefined {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.trim() ? first : undefined;
}

/** Read DRF errors: `{detail: "..."}` or `{field: ["..."]}`. */
function readErrors(data: unknown) {
  const fieldErrors: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { message: undefined, fieldErrors };
  }
  const { detail, ...fields } = data as Record<string, unknown>;
  const message = firstMessage(detail);
  if (message) {
    return { message, fieldErrors };
  }
  for (const [field, value] of Object.entries(fields)) {
    const error = firstMessage(value);
    if (error) {
      fieldErrors[field] = error;
    }
  }
  const [first] = Object.entries(fieldErrors);
  return { message: first && `${fieldLabel(first[0])}: ${first[1]}`, fieldErrors };
}

/** "unit_price" becomes "Unit price". */
function fieldLabel(field: string): string {
  const words = field.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

/** `fetch` rejects with a browser-specific message when the network fails. */
async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) {
      throw error;
    }
    throw new ApiError(0);
  }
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

/**
 * Get a new access token, or null after ending a session the server no longer accepts. Throws
 * when the server can't answer, so a dropped connection never signs anyone out.
 */
async function requestNewAccessToken(): Promise<string | null> {
  const current = getStoredSession();
  if (!current) {
    return null;
  }
  const response = await request(`${API_BASE_URL}/auth/jwt/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: current.refresh }),
  });
  const data = await parseResponseBody(response);
  if (!response.ok && response.status !== 401) {
    throw new ApiError(response.status, data);
  }

  const latest = getStoredSession();
  if (latest?.refresh !== current.refresh) {
    // Signed out, or signed in again, while waiting.
    return latest?.access ?? null;
  }
  if (!response.ok) {
    clearStoredSession();
    return null;
  }
  const { access } = data as { access: string };
  setStoredSession({ ...latest, access });
  return access;
}

/** Requests that fail at the same time share one refresh. */
function refreshAccessToken(): Promise<string | null> {
  refreshPromise ??= requestNewAccessToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { skipAuth = false, _retry = false, ...init } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers = new Headers(init.headers);
  // The browser sets the type of a file upload itself.
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    const session = getStoredSession();
    if (session?.access && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${session.access}`);
    }
  }

  const response = await request(url, { ...init, headers });

  if (
    response.status === 401 &&
    !skipAuth &&
    !_retry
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
    throw new ApiError(response.status, payload);
  }

  return payload as T;
}
