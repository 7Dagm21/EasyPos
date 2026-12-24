import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/auth/AuthContext";
import type { SentCode } from "@/components/email-code-form";
import { getStoredSession, setStoredSession } from "@/auth/storage";
import { queryKeys } from "@/lib/query-keys";
import {
  addMember,
  cancelEmailChange,
  changePassword,
  confirmEmailChange,
  createStore,
  fetchMembers,
  fetchProfile,
  fetchStore,
  removeMember,
  resendEmailCode,
  startEmailChange,
  updateMemberRole,
  updateProfile,
  updateStore,
} from "./-api";
import type { MemberRole, Profile } from "./-type";

export const profileQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.profile, queryFn: fetchProfile });

export const storeQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.store, queryFn: fetchStore });

export const membersQueryOptions = () =>
  queryOptions({ queryKey: queryKeys.members, queryFn: fetchMembers });

/** Keep the stored session in step with the server, such as when an owner changes your role. */
export function useSessionSync() {
  const { user, updateSessionUser } = useAuth();
  const { data: profile } = useQuery(profileQueryOptions());

  useEffect(() => {
    if (!user || !profile || user.id !== profile.id) {
      return;
    }
    const { full_name, email, role } = profile;
    if (user.full_name !== full_name || user.email !== email || user.role !== role) {
      updateSessionUser({ full_name, email, role });
    }
    // Only when the server's answer changes: the session is what gets updated.
  }, [profile]);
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
    onSuccess: async (store) => {
      queryClient.setQueryData(storeQueryOptions().queryKey, store);
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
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
