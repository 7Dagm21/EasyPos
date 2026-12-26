import { afterEach, describe, expect, test, vi } from "vitest";
import { moneyField } from "@/lib/number-field";
import { findByCode } from "@/lib/product-search";
import { addDays, countDays, storeToday } from "@/lib/store-dates";

describe("scanning a barcode or SKU", () => {
  const category = { name: "Food" };
  const tea = { name: "Tea", sku: "TEA-1", barcode: "6001", category };
  // Its SKU is the barcode of the tea.
  const milk = { name: "Milk", sku: "6001", barcode: "", category };

  test("finds an exact match only, barcodes first", () => {
    expect(findByCode([milk, tea], " 6001 ")).toBe(tea);
    expect(findByCode([milk, tea], "tea-1")).toBe(tea);
    expect(findByCode([milk, tea], "600")).toBeUndefined();
  });

  test("an empty field doesn't match a product without a barcode", () => {
    expect(findByCode([milk, tea], " ")).toBeUndefined();
  });
});

describe("store days", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("a day starts at midnight in Addis Ababa", () => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-12-31T20:59:59Z");
    expect(storeToday()).toBe("2026-12-31");
    vi.setSystemTime("2026-12-31T21:00:00Z");
    expect(storeToday()).toBe("2027-01-01");
  });

  test("counts across months and leap days", () => {
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(countDays("2026-12-01", "2026-12-31")).toBe(31);
    expect(countDays("2026-12-26", "2026-12-26")).toBe(1);
    expect(countDays("2026-12-26", "2026-12-25")).toBe(0);
  });
});

describe("money fields", () => {
  const field = moneyField("Enter an amount.");

  test.each([
    ["0", 0],
    [" 19.99 ", 19.99],
    ["1234.5", 1234.5],
  ])("accepts %s", (text, amount) => {
    expect(field.parse(text)).toBe(amount);
  });

  test.each(["", " ", "-1", "abc", "1.234"])("refuses '%s'", (text) => {
    expect(field.safeParse(text).success).toBe(false);
  });
});
