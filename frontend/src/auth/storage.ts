import type { StoredImage } from "@/lib/images";

export type UserRole = "owner" | "manager" | "cashier";

export interface AuthUser {
  id: number;
  username: string;
  email?: string;
  full_name: string;
  photo?: StoredImage | null;
  /** Null for someone who doesn't belong to a store. */
  role: UserRole | null;
}

export interface AuthSession {
  access: string;
  refresh: string;
  user: AuthUser;
}

const AUTH_STORAGE_KEY = "easypos.auth.session";
type AuthListener = (session: AuthSession | null) => void;
const listeners = new Set<AuthListener>();

function notifyListeners(session: AuthSession | null): void {
  for (const listener of listeners) {
    listener(session);
  }
}

export function getStoredSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (parsed.access && parsed.refresh && parsed.user?.username) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  }
  notifyListeners(session);
}

export function clearStoredSession(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  }
  notifyListeners(null);
}

export function subscribeAuthSession(listener: AuthListener): () => void {
  // The storage event reports changes made in other tabs, such as signing out.
  function handleStorage(event: StorageEvent) {
    if (event.key === AUTH_STORAGE_KEY || event.key === null) {
      listener(getStoredSession());
    }
  }
  listeners.add(listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}
