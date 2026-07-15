import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSession, submitAnswer, finalizeSession } from "@/lib/coach.functions";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { Loader2, ChevronRight, CheckCircle2 } from "lucide-react";
import ReactMarkdown from "react-markdown";

const sessionQuery = (id: string) =>
  queryOptions({
    queryKey: ["session", id],
    queryFn: () => getSession({ data: { sessionId: id } }),
  });

export const Route = createFileRoute("/_authenticated/session/$sessionId")({
  head: () => ({ meta: [{ title: "Session — Loom" }] }),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(sessionQuery(params.sessionId)),
  component: SessionPage,
});

function SessionPage() {
  const { sessionId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(sessionQuery(sessionId));
  const submitFn = useServerFn(submitAnswer);
  const finalizeFn = useServerFn(finalizeSession);

  const answersByQ = useMemo(
    () => new Map(data.answers.map((a) => [a.question_id, a])),
    [data.answers],
  );
  const firstUnanswered = data.questions.find((q) => !answersByQ.has(q.id));
  const [activeId, setActiveId] = useState<string>(firstUnanswered?.id ?? data.questions[0]?.id);
  const [text, setText] = useState("");

  const submitMut = useMutation({
    mutationFn: async (questionId: string) =>
      submitFn({ data: { questionId, answerText: text } }),
    onSuccess: async () => {
      setText("");
      await qc.invalidateQueries({ queryKey: ["session", sessionId] });
      toast.success("Feedback ready");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to submit"),
  });

  const finalizeMut = useMutation({
    mutationFn: async () => finalizeFn({ data: { sessionId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      navigate({ to: "/session/$sessionId/summary", params: { sessionId } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to finalize"),
  });

  const total = data.questions.length;
  const answered = data.answers.length;
  const activeQ = data.questions.find((q) => q.id === activeId);
  const activeAnswer = activeQ ? answersByQ.get(activeQ.id) : undefined;
  const isComplete = data.session.status === "completed";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {data.session.role}{" "}
            <span className="text-muted-foreground">· {data.session.seniority}</span>
          </h1>
          <span className="text-sm text-muted-foreground">
            {answered} of {total} answered
          </span>
        </div>
        <Progress value={(answered / Math.max(total, 1)) * 100} className="mt-2 h-1.5" />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {data.questions.map((q, i) => {
          const done = answersByQ.has(q.id);
          const isActive = q.id === activeId;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setActiveId(q.id);
                setText("");
              }}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                isActive
                  ? "border-primary bg-primary/5"
                  : "border-border bg-surface hover:border-primary/50"
              }`}
            >
              <span
                className={`grid h-6 w-6 flex-none place-items-center rounded-full text-[10px] ${
                  done
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="truncate">{q.topic}</span>
            </button>
          );
        })}
      </div>

      {activeQ && (
        <Card>
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{activeQ.topic}</Badge>
              <Badge variant="outline" className="capitalize">
                {activeQ.difficulty}
              </Badge>
            </div>
            <CardTitle className="text-lg leading-relaxed">{activeQ.prompt}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeAnswer ? (
              <AnswerReview answer={activeAnswer} />
            ) : (
              <>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type your answer. Be specific — structure, tradeoffs, examples."
                  className="min-h-56"
                  maxLength={6000}
                  disabled={submitMut.isPending}
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{text.length} / 6000</span>
                  <Button
                    onClick={() => submitMut.mutate(activeQ.id)}
                    disabled={submitMut.isPending || text.trim().length < 5}
                  >
                    {submitMut.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Evaluating…
                      </>
                    ) : (
                      <>
                        Submit answer <ChevronRight className="ml-1 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {answered === total && !isComplete && (
        <div className="flex justify-end">
          <Button size="lg" onClick={() => finalizeMut.mutate()} disabled={finalizeMut.isPending}>
            {finalizeMut.isPending ? "Finalizing…" : "Finish session"}
          </Button>
        </div>
      )}
      {isComplete && (
        <div className="flex justify-end">
          <Button
            size="lg"
            onClick={() =>
              navigate({ to: "/session/$sessionId/summary", params: { sessionId } })
            }
          >
            View summary
          </Button>
        </div>
      )}
    </div>
  );
}

function AnswerReview({
  answer,
}: {
  answer: {
    answer_text: string;
    overall: number | null;
    rubric: unknown;
    strengths: string[];
    gaps: string[];
    model_answer: string | null;
  };
}) {
  const r = (answer.rubric ?? {}) as Record<string, number>;
  const rubric = [
    { key: "Correctness", value: Number(r.correctness) || 0 },
    { key: "Depth", value: Number(r.depth) || 0 },
    { key: "Clarity", value: Number(r.clarity) || 0 },
    { key: "Structure", value: Number(r.structure) || 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
        <div className="mb-1.5 text-xs uppercase tracking-wide text-muted-foreground">
          Your answer
        </div>
        <p className="whitespace-pre-wrap">{answer.answer_text}</p>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-3xl font-semibold">
          {answer.overall != null ? Number(answer.overall).toFixed(1) : "—"}
          <span className="text-base text-muted-foreground">/10</span>
        </div>
        <div className="flex-1 space-y-1.5">
          {rubric.map((r) => (
            <div key={r.key} className="flex items-center gap-3 text-xs">
              <span className="w-24 text-muted-foreground">{r.key}</span>
              <Progress value={(r.value / 10) * 100} className="h-1.5 flex-1" />
              <span className="w-10 text-right font-mono">{r.value.toFixed(1)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold text-success">Strengths</h4>
          <ul className="mt-2 space-y-1.5 text-sm">
            {answer.strengths.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-success">+</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-destructive">Gaps</h4>
          <ul className="mt-2 space-y-1.5 text-sm">
            {answer.gaps.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-destructive">−</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {answer.model_answer && (
        <details className="rounded-lg border border-border bg-surface p-4 text-sm">
          <summary className="cursor-pointer text-sm font-semibold">Model answer</summary>
          <div className="prose prose-sm mt-3 max-w-none dark:prose-invert">
            <ReactMarkdown>{answer.model_answer}</ReactMarkdown>
          </div>
        </details>
      )}
    </div>
  );
}
