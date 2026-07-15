import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getDashboard } from "@/lib/coach.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { Plus, TrendingDown, Sparkles } from "lucide-react";

const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboard(),
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Loom" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQuery),
  component: Dashboard,
});

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery);
  const { sessions, weakTopics, rubricAvg, stats } = data;

  const radarData = [
    { dim: "Correctness", value: rubricAvg.correctness },
    { dim: "Depth", value: rubricAvg.depth },
    { dim: "Clarity", value: rubricAvg.clarity },
    { dim: "Structure", value: rubricAvg.structure },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Your practice</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything you've worked on, and what to fix next.
          </p>
        </div>
        <Button asChild size="lg">
          <Link to="/session/new">
            <Plus className="mr-1.5 h-4 w-4" /> Start a session
          </Link>
        </Button>
      </div>

      {stats.totalAnswers === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Sessions" value={stats.totalSessions} />
            <StatCard label="Completed" value={stats.completed} />
            <StatCard label="Answers" value={stats.totalAnswers} />
            <StatCard label="Avg score" value={stats.avgScore.toFixed(1)} suffix="/10" />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Rubric breakdown</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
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

            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-center gap-2 space-y-0">
                <TrendingDown className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Practice these next</CardTitle>
              </CardHeader>
              <CardContent>
                {weakTopics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Complete a couple more answers to see personalized recommendations.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {weakTopics.map((t) => (
                      <li key={t.topic}>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="font-medium">{t.topic}</span>
                          <span className="text-muted-foreground">
                            {t.avg.toFixed(1)}/10 · {t.samples} answer{t.samples > 1 ? "s" : ""}
                          </span>
                        </div>
                        <Progress value={(t.avg / 10) * 100} className="mt-2 h-1.5" />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent sessions</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {sessions.slice(0, 8).map((s) => (
                  <li key={s.id}>
                    <Link
                      to={s.status === "completed" ? "/session/$sessionId/summary" : "/session/$sessionId"}
                      params={{ sessionId: s.id }}
                      className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-accent/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {s.role}{" "}
                          <span className="text-muted-foreground">· {s.seniority}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {s.focus_tags.slice(0, 4).map((t) => (
                            <Badge key={t} variant="secondary" className="text-xs">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="text-right text-sm">
                        <div className="font-semibold">
                          {s.overall_score != null ? `${Number(s.overall_score).toFixed(1)}/10` : "—"}
                        </div>
                        <div className="text-xs capitalize text-muted-foreground">{s.status}</div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, suffix }: { label: string; value: number | string; suffix?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold">
          {value}
          {suffix && <span className="text-base text-muted-foreground">{suffix}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <Sparkles className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Your first session</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Pick a role, a level, and a few focus areas. Loom will generate a set of tailored
            questions and give you rubric-based feedback on each answer.
          </p>
        </div>
        <Button asChild size="lg">
          <Link to="/session/new">
            <Plus className="mr-1.5 h-4 w-4" /> Start now
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
