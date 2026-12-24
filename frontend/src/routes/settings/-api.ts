import { apiFetch } from "@/lib/api-client";
import type {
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

export function changePassword(input: PasswordInput): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/change-password/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchStore(): Promise<Store> {
  return apiFetch<Store>("/auth/workspace/");
}

export function updateStore(input: StoreInput): Promise<Store> {
  return apiFetch<Store>("/auth/workspace/", { method: "PATCH", body: JSON.stringify(input) });
}

export async function fetchMembers(): Promise<Member[]> {
  const data = await apiFetch<{ members: Member[] }>("/auth/workspace/members/");
  return data.members;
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
