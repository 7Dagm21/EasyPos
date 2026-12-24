import { clearStoredSession, getStoredSession, setStoredSession } from "@/auth/storage";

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

// --- Authentication, OTP, Workspace, Profile & Password API helpers ---

export interface RegisterInput {
  full_name: string;
  username: string;
  email: string;
  password: string;
  password_confirm: string;
}

export interface RegisterResponse {
  message: string;
  /** Sent only by local development servers. */
  dev_otp?: string;
  user: {
    id: number;
    username: string;
    email?: string;
    full_name: string;
    role: string;
    is_email_verified?: boolean;
  };
}

export function registerRequest(payload: RegisterInput): Promise<RegisterResponse> {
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
  /** Sent only by local development servers. */
  dev_otp?: string;
  user?: {
    id: number;
    username: string;
    email?: string;
    full_name: string;
    role: string;
    is_email_verified?: boolean;
  };
}

export function verifyOtpRequest(payload: VerifyOtpInput): Promise<OtpActionResponse> {
  return apiFetch<OtpActionResponse>("/auth/verify-otp/", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export function resendOtpRequest(email: string): Promise<OtpActionResponse> {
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
