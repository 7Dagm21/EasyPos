import { DateFilter } from "@/components/date-filter";
import { FilterChips } from "@/components/filter-chips";
import { addDays, storeToday } from "@/lib/store-dates";
import type { ReportRange, ReportSearch } from "../-type";

function presets(): { value: string; label: string; range: ReportRange }[] {
  const today = storeToday();
  const range = (from: string) => ({ value: from, range: { from, to: today } });
  return [
    { label: "Today", ...range(today) },
    { label: "Last 7 days", ...range(addDays(today, -6)) },
    { label: "Last 30 days", ...range(addDays(today, -29)) },
    { label: "Last 12 months", ...range(addDays(today, -364)) },
  ];
}

interface ReportFiltersProps {
  range: ReportRange;
  onChange: (patch: ReportSearch) => void;
}

export function ReportFilters({ range, onChange }: ReportFiltersProps) {
  const { from, to } = range;
  const options = presets();
  // Every preset ends today, so its first day tells them apart.
  const selected = to === storeToday() && options.some(({ value }) => value === from) ? from : null;

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <FilterChips<string | null>
        label="Days in the report"
        options={options}
        value={selected}
        onChange={(value) => onChange(options.find((option) => option.value === value)?.range ?? {})}
      />
      <div className="flex w-full gap-3 sm:w-auto">
        <DateFilter
          label="From"
          value={from}
          max={to}
          onChange={(value) => onChange({ from: value })}
        />
        <DateFilter label="To" value={to} min={from} onChange={(value) => onChange({ to: value })} />
      </div>
    </div>
  );
}
