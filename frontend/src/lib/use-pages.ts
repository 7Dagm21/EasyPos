import { useState } from "react";

/** Splits a loaded list into pages. Spread `pagination` into a Pagination component. */
export function usePages<Item>(items: Item[], pageSize: number) {
  const [selected, setPage] = useState(1);
  // The list can get shorter than the chosen page, for example after a search.
  const page = Math.min(selected, Math.max(1, Math.ceil(items.length / pageSize)));
  return {
    visible: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: items.length, onChange: setPage },
    goToFirstPage: () => setPage(1),
  };
}
