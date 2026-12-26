import { useEffect, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { ReceiptFilters as Filters } from "../-type";

interface ReceiptFiltersProps {
  filters: Filters;
  onChange: (patch: Filters) => void;
}

export function ReceiptFilters({ filters, onChange }: ReceiptFiltersProps) {
  const { search = "", from, to } = filters;
  const [text, setText] = useState(search);
  const typed = useDebouncedValue(text.trim());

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

  return (
    <div className="flex flex-wrap items-end gap-3">
      <SearchInput
        label="Search receipts"
        placeholder="Search receipt, customer, or cashier"
        value={text}
        onChange={setText}
        className="sm:max-w-80"
      />
      <div className="flex w-full gap-3 sm:ml-auto sm:w-auto">
        <DateFilter
          label="From"
          value={from}
          max={to}
          onChange={(value) => onChange({ from: value })}
        />
        <DateFilter label="To" value={to} min={from} onChange={(value) => onChange({ to: value })} />
      </div>
      {(search || from || to) && (
        <Button
          variant="outline"
          onClick={() => {
            setText("");
            onChange({ search: undefined, from: undefined, to: undefined });
          }}
        >
          Clear
        </Button>
      )}
    </div>
  );
}

interface DateFilterProps {
  label: string;
  value?: string;
  min?: string;
  max?: string;
  onChange: (value: string | undefined) => void;
}

function DateFilter({ label, value = "", onChange, ...limits }: DateFilterProps) {
  return (
    <label className="min-w-0 flex-1 space-y-1.5 text-sm font-medium sm:flex-none">
      <span className="block">{label}</span>
      <Input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value || undefined)}
        {...limits}
      />
    </label>
  );
}
