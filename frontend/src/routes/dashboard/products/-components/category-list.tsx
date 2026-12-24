import { Link } from "@tanstack/react-router";
import { FolderOpen, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { FormStatus } from "@/components/form-status";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePages } from "@/lib/use-pages";
import { useDeleteCategory } from "../-queries";
import type { Category } from "../-type";

const PAGE_SIZE = 10;

interface CategoryListProps {
  categories: Category[];
  onDeleted: (category: Category) => void;
}

export function CategoryList({ categories, onDeleted }: CategoryListProps) {
  const [search, setSearch] = useState("");
  const text = search.trim().toLowerCase();
  const matching = categories.filter(({ name, description }) =>
    [name, description].some((value) => value.toLowerCase().includes(text)),
  );
  const { visible, pagination, goToFirstPage } = usePages(matching, PAGE_SIZE);

  return (
    <div className="space-y-4">
      <SearchInput
        label="Search categories"
        placeholder="Search by name or description"
        value={search}
        onChange={(value) => {
          setSearch(value);
          goToFirstPage();
        }}
        className="sm:max-w-72"
      />
      {visible.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visible.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                onDeleted={() => onDeleted(category)}
              />
            ))}
          </div>
          <Pagination label="Category pages" {...pagination} />
        </>
      ) : (
        <EmptyState
          icon={FolderOpen}
          title="No categories match"
          description="Try a different search."
        />
      )}
    </div>
  );
}

function CategoryCard({ category, onDeleted }: { category: Category; onDeleted: () => void }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const remove = useDeleteCategory();
  const count = category.product_count;

  if (isConfirming) {
    return (
      <Card className="justify-between">
        <CardHeader>
          <CardTitle className="break-words">Delete {category.name}?</CardTitle>
          <CardDescription>This can't be undone.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <FormStatus error={remove.error?.message} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                remove.reset();
                setIsConfirming(false);
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={remove.isPending}
              // A callback passed to mutate() is skipped once this card is gone from the list.
              // A failure is shown above through remove.error.
              onClick={() => void remove.mutateAsync(category.id).then(onDeleted, () => undefined)}
            >
              {remove.isPending ? "Deleting..." : "Delete category"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="justify-between">
      <CardHeader>
        <CardTitle className="break-words">{category.name}</CardTitle>
        <CardDescription className="break-words whitespace-pre-line">
          {category.description || "No description."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/dashboard/products"
          search={{ category: category.slug }}
          className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {count} {count === 1 ? "product" : "products"}
        </Link>
        <div className="flex gap-2">
          {/* The server refuses to delete a category that still has products. */}
          <Button
            size="sm"
            variant="outline"
            disabled={count > 0}
            aria-label={`Delete ${category.name}`}
            onClick={() => setIsConfirming(true)}
          >
            <Trash2 />
            Delete
          </Button>
          <Button size="sm" asChild>
            <Link
              to="/dashboard/products/categories/$categoryId"
              params={{ categoryId: String(category.id) }}
              aria-label={`Edit ${category.name}`}
            >
              <Pencil />
              Edit
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
