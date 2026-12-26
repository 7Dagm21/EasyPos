import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateStockData, queryKeys } from "@/lib/query-keys";
import { submitCheckout } from "./-api";
import type { CheckoutInput } from "./-type";

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => submitCheckout(input),
    // Also after an error, because the stock may have changed. Not awaited, so the receipt
    // shows without waiting for the lists to reload.
    onSettled: () => {
      void invalidateStockData(queryClient);
      void queryClient.invalidateQueries({ queryKey: queryKeys.sales });
      void queryClient.invalidateQueries({ queryKey: queryKeys.shifts });
    },
  });
}
