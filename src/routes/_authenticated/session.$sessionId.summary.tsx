import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getSession } from "@/lib/coach.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";

const sessionQuery = (id: string) =>
  queryOptions({
    queryKey: ["session", id],
    queryFn: () => getSession({ data: { sessionId: id } }),
  });

export const Route = createFileRoute("/_authenticated/session/$sessionId/summary")({
  head: () => ({ meta: [{ title: "Summary — Loom" }] }),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(sessionQuery(params.sessionId)),
  component: SummaryPage,
});

function SummaryPage() {
  const { sessionId } = Route.useParams();
  const { data } = useSuspenseQuery(sessionQuery(sessionId));

  const rubricAvg = { correctness: 0, depth: 0, clarity: 0, structure: 0 };
  for (const a of data.answers) {
    const r = (a.rubric ?? {}) as Record<string, number>;
    rubricAvg.correctness += Number(r.correctness) || 0;
    rubricAvg.depth += Number(r.depth) || 0;
    rubricAvg.clarity += Number(r.clarity) || 0;
    rubricAvg.structure += Number(r.structure) || 0;
  }
  const n = Math.max(data.answers.length, 1);
  const radarData = [
    { dim: "Correctness", value: rubricAvg.correctness / n },
    { dim: "Depth", value: rubricAvg.depth / n },
    { dim: "Clarity", value: rubricAvg.clarity / n },
    { dim: "Structure", value: rubricAvg.structure / n },
  ];

  const overall = data.session.overall_score ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="text-xs uppercase tracking-wide text-muted-foreground">Session summary</div>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {data.session.role}{" "}
          <span className="text-muted-foreground">· {data.session.seniority}</span>
        </h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {data.session.focus_tags.map((t: string) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="flex flex-col items-center justify-center p-8">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Overall</div>
            <div className="mt-2 text-6xl font-semibold tabular-nums">
              {Number(overall).toFixed(1)}
              <span className="text-2xl text-muted-foreground">/10</span>
            </div>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Averaged across {data.answers.length} answer{data.answers.length === 1 ? "" : "s"}.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rubric breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--color-border)" />
                <PolarAngleAxis
                  dataKey="dim"
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
                />
                <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
                <Radar
                  dataKey="value"
                  stroke="var(--color-primary)"
                  fill="var(--color-primary)"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Question breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-border">
            {data.questions.map((q, i) => {
              const a = data.answers.find((x) => x.question_id === q.id);
              return (
                <li key={q.id} className="px-6 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">Q{i + 1} · {q.topic}</div>
                      <div className="mt-1 truncate font-medium">{q.prompt}</div>
                    </div>
                    <div className="text-right font-semibold tabular-nums">
                      {a?.overall != null ? Number(a.overall).toFixed(1) : "—"}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="secondary">
          <Link to="/session/$sessionId" params={{ sessionId }}>
            Review answers
          </Link>
        </Button>
        <Button asChild>
          <Link to="/session/new">Start another session</Link>
        </Button>
      </div>
    </div>
  );
}
