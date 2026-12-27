import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { Store, X } from "lucide-react";
import { useEffect, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { catalogChoicesQueryOptions } from "../-queries";
import { CATALOG_ADDED, CATALOG_SORTS } from "../-schema";
import type { CatalogFilters as Filters } from "../-type";
import { focusProductSearch, PRODUCT_SEARCH_ID } from "../../-layout/product-search-link";

const ALL = "all";

interface CatalogFiltersProps {
  filters: Filters;
  /** The name of the store in `filters`, once it is known. */
  storeName?: string;
  onChange: (patch: Filters) => void;
}

export function CatalogFilters({ filters, storeName, onChange }: CatalogFiltersProps) {
  const { search = "", store, category, added, sort = "newest" } = filters;
  const { data: choices } = useQuery(catalogChoicesQueryOptions(store));
  const [text, setText] = useState(search);
  const typed = useDebouncedValue(text.trim());
  const hash = useLocation({ select: (location) => location.hash });

  useEffect(() => {
    if (typed !== search) {
      onChange({ search: typed || undefined });
    }
    // Only when typing stops. Clearing the filters also changes `search`.
  }, [typed]);

  useEffect(() => {
    if (!search) {
      setText("");
    }
  }, [search]);

  // Opened from the search link in the top bar of another page.
  useEffect(() => {
    if (hash === PRODUCT_SEARCH_ID) {
      focusProductSearch();
    }
  }, [hash]);

  return (
    <div className="space-y-4">
      <SearchInput
        id={PRODUCT_SEARCH_ID}
        label="Search products"
        placeholder="Search products, categories, or stores"
        value={text}
        onChange={setText}
        className="mx-auto max-w-2xl [&_input]:h-14 [&_input]:scroll-mt-24 [&_input]:rounded-full [&_input]:border-transparent [&_input]:pl-12 [&_input]:text-base [&_input]:shadow-[0_0.5rem_1.5rem_rgb(11_46_107/0.12)] [&_input]:ring-1 [&_input]:ring-primary/10 [&_svg]:left-5"
      />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <FilterSelect
          label="Category"
          all="All categories"
          value={category}
          options={(choices?.categories ?? []).map((name) => ({ value: name, label: name }))}
          onChange={(value) => onChange({ category: value })}
        />
        <FilterSelect
          label="Date added"
          all="Added any time"
          value={added}
          options={CATALOG_ADDED}
          onChange={(value) => onChange({ added: value })}
        />
        <FilterSelect
          label="Sort by"
          value={sort}
          options={CATALOG_SORTS}
          onChange={(value) => onChange({ sort: value === "newest" ? undefined : value })}
        />
        {store && (
          <Button
            variant="secondary"
            className="h-10 rounded-full px-4"
            aria-label={`Show every store, not only ${storeName ?? "this one"}`}
            onClick={() => onChange({ store: undefined })}
          >
            <Store />
            {storeName ?? "One store"}
            <X />
          </Button>
        )}
        {(search || category || added) && (
          <Button
            variant="outline"
            className="h-10 rounded-full px-4"
            onClick={() => {
              setText("");
              onChange({ search: undefined, category: undefined, added: undefined });
            }}
          >
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}

interface FilterSelectProps<Value extends string> {
  label: string;
  /** The choice that doesn't filter. Leave it out when something is always chosen. */
  all?: string;
  value: Value | undefined;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value | undefined) => void;
}

function FilterSelect<Value extends string>({
  label,
  all,
  value,
  options,
  onChange,
}: FilterSelectProps<Value>) {
  return (
    <Select
      value={value ?? ALL}
      onValueChange={(next) => onChange(next === ALL ? undefined : (next as Value))}
    >
      <SelectTrigger aria-label={label} className="w-full rounded-full border-primary/10 bg-card px-4 data-[size=default]:h-10 sm:w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {all && <SelectItem value={ALL}>{all}</SelectItem>}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
