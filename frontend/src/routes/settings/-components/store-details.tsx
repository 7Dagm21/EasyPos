import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import type { Store } from "../-type";

/** For members who can't edit the store. */
export function StoreDetails({ store }: { store: Store }) {
  const facts = [
    ["Store name", store.name],
    ["Description", store.description || "None"],
    ["Owner", store.owner_username],
    ["Created", formatDate(store.created_at)],
  ];
  return (
    <Card>
      <CardContent>
        <dl className="grid gap-5 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
