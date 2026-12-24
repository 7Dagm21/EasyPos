import type { AuthSession } from "@/auth/storage";
import type { SentCode } from "@/components/email-code-form";
import { apiFetch } from "@/lib/api-client";
import type {
  EmailInput,
  Member,
  MemberInput,
  MemberRole,
  PasswordInput,
  Profile,
  ProfileInput,
  Store,
  StoreInput,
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

type Tokens = Pick<AuthSession, "access" | "refresh">;

/** Ends every other session and returns new tokens for this one. */
export function changePassword(input: PasswordInput): Promise<Tokens> {
  return apiFetch<Tokens>("/auth/change-password/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchStore(): Promise<Store> {
  return apiFetch<Store>("/auth/workspace/");
}

export function createStore(name: string): Promise<Store> {
  return apiFetch<Store>("/auth/workspace/", { method: "POST", body: JSON.stringify({ name }) });
}

export function updateStore(input: StoreInput): Promise<Store> {
  return apiFetch<Store>("/auth/workspace/", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchMembers(): Promise<Member[]> {
  return apiFetch<Member[]>("/auth/workspace/members/");
}

export function addMember(input: MemberInput): Promise<Member> {
  return apiFetch<Member>("/auth/workspace/members/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateMemberRole(id: number, role: MemberRole): Promise<Member> {
  return apiFetch<Member>(`/auth/workspace/members/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function removeMember(id: number): Promise<void> {
  return apiFetch<void>(`/auth/workspace/members/${id}/`, { method: "DELETE" });
}
