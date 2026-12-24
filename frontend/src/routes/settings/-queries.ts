import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthContext";
import { resendOtpRequest, verifyOtpRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import {
  addMember,
  changePassword,
  fetchMembers,
  fetchProfile,
  fetchStore,
  removeMember,
  updateMemberRole,
  updateProfile,
  updateStore,
} from "./-api";
import type { MemberRole } from "./-type";

export const profileQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.profile, queryFn: fetchProfile });

export const storeQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.store, queryFn: fetchStore });

export const membersQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.members, queryFn: fetchMembers });

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { updateSessionUser } = useAuth();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (profile) => {
      updateSessionUser({ full_name: profile.full_name, email: profile.email });
      queryClient.setQueryData(profileQueryOptions().queryKey, profile);
      void queryClient.invalidateQueries({ queryKey: queryKeys.members });
    },
    // The server saves a new email even when sending the code fails, so reload the real state.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: verifyOtpRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

export function useResendEmailCode() {
  return useMutation({ mutationFn: resendOtpRequest });
}

export function useChangePassword() {
  return useMutation({ mutationFn: changePassword });
}

export function useUpdateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateStore,
    onSuccess: (store) => {
      queryClient.setQueryData(storeQueryOptions().queryKey, store);
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
}

export function useAddMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addMember,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.members }),
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: number; role: MemberRole }) => updateMemberRole(id, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.members }),
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeMember,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.members }),
  });
}
