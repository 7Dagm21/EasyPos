import type { AuthSession } from "@/auth/storage";
import type { SentCode } from "@/components/code-form";
import { apiFetch } from "@/lib/api-client";
import type {
  EmailInput,
  LoginMethods,
  Member,
  MemberDetailsInput,
  MemberHistoryPage,
  MemberInput,
  MemberRole,
  OverviewDays,
  PasswordInput,
  PhoneInput,
  Profile,
  ProfileInput,
  StoreInput,
  StoresOverview,
  Workspace,
} from "./-type";

export function fetchProfile(): Promise<Profile> {
  return apiFetch<Profile>("/auth/profile/");
}

export function updateProfile(input: ProfileInput): Promise<Profile> {
  return apiFetch<Profile>("/auth/profile/", { method: "PATCH", body: JSON.stringify(input) });
}

export function startEmailChange(input: EmailInput): Promise<SentCode & { user: Profile }> {
  return apiFetch("/auth/email/", { method: "POST", body: JSON.stringify(input) });
}

export function resendEmailCode(): Promise<SentCode> {
  return apiFetch<SentCode>("/auth/email/resend/", { method: "POST" });
}

export function confirmEmailChange(otp: string): Promise<Profile> {
  return apiFetch<Profile>("/auth/email/confirm/", {
    method: "POST",
    body: JSON.stringify({ otp }),
  });
}

export function cancelEmailChange(): Promise<Profile> {
  return apiFetch<Profile>("/auth/email/", { method: "DELETE" });
}

export function updatePhone(input: PhoneInput): Promise<Profile> {
  return apiFetch<Profile>("/auth/phone/", { method: "POST", body: JSON.stringify(input) });
}

export function updateLoginMethods(input: Partial<LoginMethods>): Promise<Profile> {
  return apiFetch<Profile>("/auth/login-methods/", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

/** Texts a code to the user's phone. Confirming it turns sign-in codes on. */
export function startOtp(current_password: string): Promise<SentCode> {
  return apiFetch<SentCode>("/auth/otp/", {
    method: "POST",
    body: JSON.stringify({ current_password }),
  });
}

export function confirmOtp(otp: string): Promise<Profile> {
  return apiFetch<Profile>("/auth/otp/confirm/", {
    method: "POST",
    body: JSON.stringify({ otp }),
  });
}

export function disableOtp(current_password: string): Promise<Profile> {
  return apiFetch<Profile>("/auth/otp/disable/", {
    method: "POST",
    body: JSON.stringify({ current_password }),
  });
}

type Tokens = Pick<AuthSession, "access" | "refresh">;

/** Ends every other session and returns new tokens for this one. */
export function changePassword(input: PasswordInput): Promise<Tokens> {
  return apiFetch<Tokens>("/auth/change-password/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** The new store is opened right away. */
export function createStore(name: string): Promise<Workspace> {
  return apiFetch<Workspace>("/auth/workspaces/", { method: "POST", body: JSON.stringify({ name }) });
}

export function fetchWorkspaces(): Promise<Workspace[]> {
  return apiFetch<Workspace[]>("/auth/workspaces/");
}

export function fetchStoresOverview(days: OverviewDays): Promise<StoresOverview> {
  return apiFetch<StoresOverview>(`/auth/workspaces/overview/?days=${days}`);
}

export function fetchWorkspace(id: string): Promise<Workspace> {
  return apiFetch<Workspace>(`/auth/workspaces/${encodeURIComponent(id)}/`);
}

export function fetchWorkspaceMembers(id: number): Promise<Member[]> {
  return apiFetch<Member[]>(`/auth/workspaces/${id}/members/`);
}

export function openWorkspace(id: number): Promise<Profile> {
  return apiFetch<Profile>(`/auth/workspaces/${id}/open/`, { method: "POST" });
}

export function updateStore(id: number, input: StoreInput): Promise<Workspace> {
  return apiFetch<Workspace>(`/auth/workspaces/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

/** The people in the open store. */
export function fetchMembers(): Promise<Member[]> {
  return apiFetch<Member[]>("/auth/workspace/members/");
}

export function fetchMember(id: string): Promise<Member> {
  return apiFetch<Member>(`/auth/workspace/members/${encodeURIComponent(id)}/`);
}

export function fetchMemberHistory(id: number, page: number): Promise<MemberHistoryPage> {
  return apiFetch<MemberHistoryPage>(`/auth/workspace/members/${id}/history/?page=${page}`);
}

export function addMember(input: MemberInput): Promise<Member> {
  return apiFetch<Member>("/auth/workspace/members/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateMember(
  id: number,
  changes: { role: MemberRole } | MemberDetailsInput,
): Promise<Member> {
  return apiFetch<Member>(`/auth/workspace/members/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function setMemberActive(id: number, isActive: boolean): Promise<Member> {
  const action = isActive ? "activate" : "deactivate";
  return apiFetch<Member>(`/auth/workspace/members/${id}/${action}/`, { method: "POST" });
}

export function removeMember(id: number): Promise<void> {
  return apiFetch<void>(`/auth/workspace/members/${id}/`, { method: "DELETE" });
}
