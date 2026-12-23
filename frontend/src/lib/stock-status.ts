export const STOCK_STATUSES = ["in_stock", "low_stock", "sold_out"] as const;

export type StockStatus = (typeof STOCK_STATUSES)[number];

export function computeStockStatus(stock: number, threshold: number): StockStatus {
  if (stock <= 0) return "sold_out";
  if (stock <= threshold) return "low_stock";
  return "in_stock";
}
