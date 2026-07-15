import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { listSessions } from "@/lib/coach.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const historyQuery = queryOptions({
  queryKey: ["sessions"],
  queryFn: () => listSessions(),
});

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "History — Loom" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(historyQuery),
  component: HistoryPage,
});

function HistoryPage() {
  const { data: sessions } = useSuspenseQuery(historyQuery);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">History</h1>
        <p className="mt-1 text-sm text-muted-foreground">All your practice sessions.</p>
      </div>

      {sessions.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            You haven't started any sessions yet.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link
                    to={
                      s.status === "completed"
                        ? "/session/$sessionId/summary"
                        : "/session/$sessionId"
                    }
                    params={{ sessionId: s.id }}
                    className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">
                        {s.role}{" "}
                        <span className="text-muted-foreground">· {s.seniority}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {s.focus_tags.slice(0, 5).map((t) => (
                          <Badge key={t} variant="secondary" className="text-xs">
                            {t}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {new Date(s.created_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right text-sm">
                      <div className="font-semibold">
                        {s.overall_score != null
                          ? `${Number(s.overall_score).toFixed(1)}/10`
                          : "—"}
                      </div>
                      <div className="text-xs capitalize text-muted-foreground">
                        {s.status}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
