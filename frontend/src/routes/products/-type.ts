import type { z } from "zod";
import type { StoredImage } from "@/lib/images";
import type { StockStatus } from "@/lib/stock-status";
import type { catalogSearchSchema } from "./-schema";

export type CatalogFilters = z.infer<typeof catalogSearchSchema>;

export interface CatalogStore {
  id: number;
  name: string;
}

/** Contact details are empty until the store's owner adds them. */
export interface CatalogStoreDetails extends CatalogStore {
  phone: string;
  email: string;
  address: string;
}

/** A product as anyone can see it, without signing in. */
export interface CatalogProduct {
  id: number;
  name: string;
  description: string;
  category: string;
  unit_price: number;
  stock_status: StockStatus;
  cover_image: StoredImage | null;
  images: StoredImage[];
  store: CatalogStore;
}

/** One product, for its own page. The days are like 2026-12-27. */
export interface CatalogProductDetails extends CatalogProduct {
  store: CatalogStoreDetails;
  added_on: string;
  updated_on: string;
}

export interface CatalogPage {
  count: number;
  results: CatalogProduct[];
}

export interface CatalogChoices {
  categories: string[];
}
