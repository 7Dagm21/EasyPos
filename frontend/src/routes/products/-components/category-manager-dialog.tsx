import { Check, FolderKanban, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useCreateCategory, useDeleteCategory, useUpdateCategory } from "../-queries";
import { categorySchema } from "../-schema";
import type { Category } from "../-type";

interface CategoryManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
}

export function CategoryManagerDialog({
  open,
  onOpenChange,
  categories,
}: CategoryManagerDialogProps) {
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const deleteMutation = useDeleteCategory();

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const result = categorySchema.safeParse({ name: newName, description: newDescription });
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    createMutation.mutate(result.data, {
      onSuccess: () => {
        setNewName("");
        setNewDescription("");
      },
    });
  }

  function handleUpdate(event: React.FormEvent, id: number) {
    event.preventDefault();
    const result = categorySchema.safeParse({ name: editName, description: editDescription });
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    updateMutation.mutate({ id, input: result.data }, { onSuccess: () => setEditingId(null) });
  }

  function startEditing(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDescription(cat.description);
  }

  const errorMessage =
    formError ||
    createMutation.error?.message ||
    updateMutation.error?.message ||
    deleteMutation.error?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <FolderKanban className="size-3.5" />
            </span>
            <span>Manage Product Categories</span>
          </DialogTitle>
          <DialogDescription>
            Organize catalog departments. Categories with assigned products are protected from deletion.
          </DialogDescription>
        </DialogHeader>

        <Separator />

        <form
          onSubmit={handleCreate}
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
        >
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name"
            required
          />
          <Input
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Description (optional)"
          />
          <Button type="submit" disabled={createMutation.isPending || !newName.trim()}>
            <Plus className="mr-1 size-4" />
            Add
          </Button>
        </form>

        {errorMessage && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
            {errorMessage}
          </p>
        )}

        <div className="max-h-72 divide-y overflow-y-auto rounded-lg border">
          {categories.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No categories created yet.
            </p>
          ) : (
            categories.map((cat) => {
              const isEditing = editingId === cat.id;
              return (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 transition-colors hover:bg-muted/40"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleUpdate(e, cat.id)}
                      className="flex flex-1 flex-wrap items-center gap-2"
                    >
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-7 w-40"
                        placeholder="Category name"
                        autoFocus
                      />
                      <Input
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="h-7 min-w-36 flex-1"
                        placeholder="Description"
                      />
                      <Button
                        type="submit"
                        size="icon-sm"
                        disabled={updateMutation.isPending || !editName.trim()}
                      >
                        <Check className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{cat.name}</span>
                          <Badge variant="outline" className="tabular-nums">
                            {cat.product_count} SKUs
                          </Badge>
                          {cat.low_stock_count > 0 && (
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-amber-800 tabular-nums dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            >
                              {cat.low_stock_count} low/out
                            </Badge>
                          )}
                        </div>
                        {cat.description && (
                          <p className="truncate text-xs text-muted-foreground">
                            {cat.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => startEditing(cat)}
                          title="Rename category"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          className="text-destructive"
                          disabled={deleteMutation.isPending || cat.product_count > 0}
                          onClick={() => deleteMutation.mutate(cat.id)}
                          title={
                            cat.product_count > 0
                              ? "Reassign or archive products before deleting"
                              : "Delete category"
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
