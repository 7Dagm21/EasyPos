export { cn } from "cn";

export function formatMoney(amount: number, currency = "ETB"): string {
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}
