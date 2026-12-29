import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { closeShift, fetchCurrentShift, fetchShifts, openShift } from "./-api";

export const shiftsQueryOptions = (page: number) =>
  queryOptions({
    queryKey: [...queryKeys.shifts, "list", page],
    queryFn: () => fetchShifts(page),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });

export const currentShiftQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.shifts, "current"],
    queryFn: fetchCurrentShift,
    staleTime: 15_000,
  });

export function useOpenShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: openShift,
    // Also after an error, because the shift may have been opened on another device.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.shifts }),
  });
}

export function useCloseShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: closeShift,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.shifts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
      ]),
  });
}
