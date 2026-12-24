import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToggleProductArchived } from "../-queries";
import type { Product } from "../-type";

interface ArchiveProductDialogProps {
  product: Product;
  onClose: () => void;
  onDone: () => void;
}

/** Archives an active product, or restores an archived one. */
export function ArchiveProductDialog({ product, onClose, onDone }: ArchiveProductDialogProps) {
  const toggle = useToggleProductArchived();
  const isActive = product.is_active;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isActive ? "Archive" : "Restore"} {product.name}?
          </DialogTitle>
          <DialogDescription>
            {isActive
              ? "It can no longer be sold. Its past sales and stock history are kept, and you can restore it later."
              : `It can be sold again, with the ${product.stock} units it had in stock.`}
          </DialogDescription>
        </DialogHeader>
        <FormStatus error={toggle.error?.message} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={isActive ? "destructive" : "default"}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate(product, { onSuccess: onDone })}
          >
            {toggle.isPending ? "Saving..." : isActive ? "Archive product" : "Restore product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
