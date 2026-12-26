import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useAuth } from "@/auth/AuthContext";
import type { SentCode } from "@/components/code-form";
import { getStoredSession, setStoredSession } from "@/auth/storage";
import { queryKeys } from "@/lib/query-keys";
import {
  addMember,
  cancelEmailChange,
  changePassword,
  confirmEmailChange,
  confirmOtp,
  createStore,
  disableOtp,
  fetchMember,
  fetchMemberHistory,
  fetchMembers,
  fetchProfile,
  fetchStoresOverview,
  fetchWorkspace,
  fetchWorkspaceMembers,
  fetchWorkspaces,
  openWorkspace,
  removeMember,
  resendEmailCode,
  setMemberActive,
  startEmailChange,
  startOtp,
  updateLoginMethods,
  updateMember,
  updatePhone,
  updateProfile,
  updateStore,
} from "./-api";
import type { Member, OverviewDays, Profile, StoreInput } from "./-type";

export const profileQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.profile, queryFn: fetchProfile });

export const workspacesQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.workspaces, queryFn: fetchWorkspaces });

export const storesOverviewQueryOptions = (days: OverviewDays) =>
  queryOptions({
    queryKey: [...queryKeys.workspaces, "overview", days],
    queryFn: () => fetchStoresOverview(days),
    placeholderData: keepPreviousData,
    // Sales happen on other devices, so ask again on every visit.
    staleTime: 0,
  });

export const workspaceQueryOptions = (id: string) =>
  queryOptions({ queryKey: [...queryKeys.workspaces, id], queryFn: () => fetchWorkspace(id) });

export const workspaceMembersQueryOptions = (id: number) =>
  queryOptions({
    queryKey: [...queryKeys.workspaces, String(id), "members"],
    queryFn: () => fetchWorkspaceMembers(id),
  });

export const membersQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.members, queryFn: fetchMembers });

export const memberQueryOptions = (id: string) =>
  queryOptions({ queryKey: [...queryKeys.members, id], queryFn: () => fetchMember(id) });

const memberHistoryKey = (id: number) => [...queryKeys.members, String(id), "history"];

export const memberHistoryQueryOptions = (id: number, page: number) =>
  queryOptions({
    queryKey: [...memberHistoryKey(id), page],
    queryFn: () => fetchMemberHistory(id, page),
    placeholderData: keepPreviousData,
    // Sign-ins happen on other devices, so ask again on every visit.
    staleTime: 0,
  });

/** Keep the stored session in step with the server, such as when an owner changes your role. */
export function useSessionSync() {
  const queryClient = useQueryClient();
  const { user, updateSessionUser } = useAuth();
  const { data: profile } = useQuery(profileQueryOptions());

  useEffect(() => {
    if (!user || !profile || user.id !== profile.id) {
      return;
    }
    const { full_name, email, role, photo } = profile;
    if (
      user.full_name !== full_name ||
      user.email !== email ||
      user.role !== role ||
      user.photo?.thumbnail_url !== photo?.thumbnail_url
    ) {
      updateSessionUser({ full_name, email, role, photo });
    }
    // Only when the server's answer changes: the session is what gets updated.
  }, [profile]);

  // Another store was opened, here or on another device: load its data instead.
  const openId = profile && (profile.workspace?.id ?? null);
  const loadedId = useRef(openId);
  useEffect(() => {
    if (openId === undefined || openId === loadedId.current) {
      return;
    }
    if (loadedId.current !== undefined) {
      void queryClient.resetQueries({
        predicate: ({ queryKey: [root] }) =>
          root !== queryKeys.profile[0] &&
          root !== queryKeys.health[0] &&
          root !== queryKeys.catalog[0],
      });
    }
    loadedId.current = openId;
  }, [openId, queryClient]);
}

/** Save the profile returned by a mutation. useSessionSync then updates the session. */
function useSetProfile() {
  const queryClient = useQueryClient();
  return (profile: Profile) => {
    queryClient.setQueryData(profileQueryOptions().queryKey, profile);
    void queryClient.invalidateQueries({ queryKey: queryKeys.members });
  };
}

export function useUpdateProfile() {
  return useMutation({ mutationFn: updateProfile, onSuccess: useSetProfile() });
}

/** `onSent` runs before the profile changes, so the code form opens with the new code. */
export function useStartEmailChange(onSent: (sent: SentCode) => void) {
  const setProfile = useSetProfile();
  return useMutation({
    mutationFn: startEmailChange,
    onSuccess: ({ user, dev_otp }) => {
      onSent({ dev_otp });
      setProfile(user);
    },
  });
}

export function useResendEmailCode() {
  return useMutation({ mutationFn: resendEmailCode });
}

export function useConfirmEmailChange() {
  return useMutation({ mutationFn: confirmEmailChange, onSuccess: useSetProfile() });
}

export function useCancelEmailChange() {
  return useMutation({ mutationFn: cancelEmailChange, onSuccess: useSetProfile() });
}

export function useUpdatePhone() {
  return useMutation({ mutationFn: updatePhone, onSuccess: useSetProfile() });
}

export function useUpdateLoginMethods() {
  return useMutation({ mutationFn: updateLoginMethods, onSuccess: useSetProfile() });
}

export function useStartOtp() {
  return useMutation({ mutationFn: startOtp });
}

export function useConfirmOtp() {
  return useMutation({ mutationFn: confirmOtp, onSuccess: useSetProfile() });
}

export function useDisableOtp() {
  return useMutation({ mutationFn: disableOtp, onSuccess: useSetProfile() });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
    onSuccess: (tokens) => {
      const session = getStoredSession();
      if (session) {
        setStoredSession({ ...session, ...tokens });
      }
    },
  });
}

export function useCreateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStore,
    // The profile names the open store, and useSessionSync then loads the rest.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

export function useOpenWorkspace() {
  return useMutation({ mutationFn: openWorkspace, onSuccess: useSetProfile() });
}

export function useUpdateStore(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StoreInput) => updateStore(id, input),
    onSuccess: (store) => {
      queryClient.setQueryData(workspaceQueryOptions(String(id)).queryKey, store);
      void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile });
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalog });
    },
  });
}

/** Refresh the list only: a removed member's own page must not ask for them again. */
function useRefreshMemberList() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces });
    return queryClient.invalidateQueries({ queryKey: queryKeys.members, exact: true });
  };
}

export function useAddMember() {
  return useMutation({ mutationFn: addMember, onSuccess: useRefreshMemberList() });
}

/** Save the member returned by a mutation, on their own page and in the list. */
function useSetMember() {
  const queryClient = useQueryClient();
  const refreshList = useRefreshMemberList();
  return (member: Member) => {
    queryClient.setQueryData(memberQueryOptions(String(member.id)).queryKey, member);
    void queryClient.invalidateQueries({ queryKey: memberHistoryKey(member.id) });
    return refreshList();
  };
}

export function useUpdateMember(id: number) {
  return useMutation({
    mutationFn: (changes: Parameters<typeof updateMember>[1]) => updateMember(id, changes),
    onSuccess: useSetMember(),
  });
}

export function useSetMemberActive() {
  return useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      setMemberActive(id, isActive),
    onSuccess: useSetMember(),
  });
}

export function useRemoveMember() {
  return useMutation({ mutationFn: removeMember, onSuccess: useRefreshMemberList() });
}
