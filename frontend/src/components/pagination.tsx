import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PaginationProps {
  /** Names the list for screen readers, such as "Team pages". */
  label: string;
  /** Starts at 1. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

/** Shows which items are visible, and page buttons once they don't fit on one page. */
export function Pagination({ label, page, pageSize, total, onChange }: PaginationProps) {
  const pageCount = Math.ceil(total / pageSize);
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p role="status" className="text-muted-foreground tabular-nums">
        Showing {first}–{last} of {total}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1}
            onClick={() => onChange(page - 1)}
          >
            <ChevronLeft />
            Previous
          </Button>
          <span className="px-1 tabular-nums">
            {page} / {pageCount}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page === pageCount}
            onClick={() => onChange(page + 1)}
          >
            Next
            <ChevronRight />
          </Button>
        </div>
      )}
    </nav>
  );
}
