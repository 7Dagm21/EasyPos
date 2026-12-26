export { cn } from "cn";

export function formatMoney(amount: number, currency = "ETB"): string {
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatDate(iso: string, month: "long" | "short" = "long"): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month,
    day: "numeric",
  });
}

export function formatDateTime(iso: string, dateStyle: "long" | "medium" = "long"): string {
  return new Date(iso).toLocaleString("en-US", { dateStyle, timeStyle: "short" });
}
