import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateStockData, queryKeys } from "@/lib/query-keys";
import { submitCheckout } from "./-api";
import type { CheckoutInput } from "./-type";

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => submitCheckout(input),
    onSuccess: () =>
      Promise.all([
        invalidateStockData(queryClient),
        queryClient.invalidateQueries({ queryKey: queryKeys.sales }),
      ]),
  });
}
