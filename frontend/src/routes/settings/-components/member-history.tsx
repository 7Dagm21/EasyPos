import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorState } from "@/components/error-state";
import { Pagination } from "@/components/pagination";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/utils";
import { memberHistoryQueryOptions } from "../-queries";
import type { Member } from "../-type";

/** The page size set by the server. */
const PAGE_SIZE = 10;

export function MemberHistory({ member }: { member: Member }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(memberHistoryQueryOptions(member.id, page));

  return (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
        <CardDescription>Sign-ins, password changes, and changes to their access.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {data && data.count > 0 ? (
          <>
            <ul className="divide-y text-sm">
              {data.results.map(({ id, message, actor, created_at }) => (
                <li key={id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
                  <span>
                    {message}
                    {actor.username !== member.username && (
                      <span className="text-muted-foreground"> by {actor.full_name}</span>
                    )}
                  </span>
                  <time dateTime={created_at} className="text-muted-foreground tabular-nums">
                    {formatDateTime(created_at)}
                  </time>
                </li>
              ))}
            </ul>
            <Pagination
              label="History pages"
              page={page}
              pageSize={PAGE_SIZE}
              total={data.count}
              onChange={setPage}
            />
          </>
        ) : data ? (
          <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
        ) : error ? (
          <ErrorState
            title="Couldn't load the history"
            message={error.message}
            onRetry={() => void refetch()}
          />
        ) : (
          <Skeleton className="h-40 rounded-lg" />
        )}
      </CardContent>
    </Card>
  );
}
