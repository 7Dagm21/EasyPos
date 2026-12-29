import { describe, expect, test } from "vitest";
import {
  canOpenPath,
  findPage,
  isPublicPage,
  NAV_GROUPS,
  SETTINGS_GROUPS,
  visibleGroups,
} from "@/routes/-layout/navigation";

function labels(groups: ReturnType<typeof visibleGroups>): string[] {
  return groups.flatMap((group) => group.pages.map((page) => page.label));
}

describe("pages for each role", () => {
  test("cashiers sell and look things up", () => {
    expect(labels(visibleGroups(NAV_GROUPS, "cashier"))).toEqual([
      "Point of sale",
      "Receipts",
      "Shifts",
      "Products",
      "Inventory",
    ]);
    expect(labels(visibleGroups(SETTINGS_GROUPS, "cashier"))).toEqual([
      "Workspaces",
      "Profile",
      "Security",
    ]);
  });

  test.each(["owner", "manager"] as const)("%s sees every dashboard page", (role) => {
    expect(visibleGroups(NAV_GROUPS, role)).toEqual(NAV_GROUPS);
  });

  test("only the owner sees roles", () => {
    expect(labels(visibleGroups(SETTINGS_GROUPS, "manager"))).not.toContain("Roles");
    expect(labels(visibleGroups(SETTINGS_GROUPS, "owner"))).toContain("Roles");
  });

  test("someone without a store only sees their own account", () => {
    expect(labels(visibleGroups(SETTINGS_GROUPS, null))).toEqual(["Profile", "Security"]);
  });
});

describe("without signing in", () => {
  test.each(["/", "/about", "/products", "/products/5"])("anyone can open %s", (path) => {
    expect(isPublicPage(path)).toBe(true);
  });

  test.each(["/dashboard", "/dashboard/products/5", "/settings/profile", "/help", "/products-old", "/about-us"])(
    "%s needs an account",
    (path) => {
      expect(isPublicPage(path)).toBe(false);
    },
  );
});

describe("opening an address directly", () => {
  test.each([
    "/dashboard/reports",
    "/dashboard/products/categories",
    "/dashboard/products/categories/new",
    "/dashboard/products/archived",
    "/dashboard/notifications",
    "/settings/team/5",
    "/settings/roles",
  ])("a cashier can't open %s", (path) => {
    expect(canOpenPath(path, "cashier")).toBe(false);
    expect(canOpenPath(path, "owner")).toBe(true);
  });

  test.each(["/", "/help", "/dashboard", "/dashboard/receipts/EPOS-1", "/dashboard/products/5"])(
    "a cashier can open %s",
    (path) => {
      expect(canOpenPath(path, "cashier")).toBe(true);
    },
  );

  test("the most specific page wins, and similar names don't match", () => {
    expect(findPage("/dashboard/products/categories")?.label).toBe("Categories");
    expect(findPage("/dashboard/products/5")?.label).toBe("Products");
    expect(findPage("/dashboard/products-old")).toBeUndefined();
  });
});
