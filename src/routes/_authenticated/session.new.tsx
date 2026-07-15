import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { startSession } from "@/lib/coach.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { X, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/session/new")({
  head: () => ({ meta: [{ title: "New session — Loom" }] }),
  component: NewSession,
});

const ROLE_PRESETS = [
  "Frontend Engineer",
  "Backend Engineer",
  "Full-Stack Engineer",
  "Data Engineer",
  "ML Engineer",
  "Product Manager",
  "Product Designer",
  "DevOps Engineer",
];

const TAG_PRESETS = [
  "React",
  "TypeScript",
  "System Design",
  "Data Structures",
  "SQL",
  "APIs",
  "Behavioral",
  "Debugging",
  "Testing",
  "Concurrency",
  "Architecture",
];

function NewSession() {
  const navigate = useNavigate();
  const startFn = useServerFn(startSession);

  const [role, setRole] = useState("Frontend Engineer");
  const [seniority, setSeniority] = useState<"Intern" | "Junior" | "Mid" | "Senior" | "Staff">(
    "Mid",
  );
  const [tags, setTags] = useState<string[]>(["React", "System Design"]);
  const [tagInput, setTagInput] = useState("");
  const [count, setCount] = useState(5);

  const mut = useMutation({
    mutationFn: async () => startFn({ data: { role, seniority, focus_tags: tags, count } }),
    onSuccess: ({ sessionId }) => {
      toast.success("Session ready");
      navigate({ to: "/session/$sessionId", params: { sessionId } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });

  function addTag(t: string) {
    const v = t.trim();
    if (!v) return;
    if (tags.includes(v)) return;
    if (tags.length >= 6) return toast.info("Up to 6 focus areas");
    setTags([...tags, v]);
    setTagInput("");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Configure your session</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tell Loom what you're preparing for. It'll generate a fresh set of questions.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6">
          <div className="space-y-2">
            <Label htmlFor="role">Target role</Label>
            <Input
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              maxLength={80}
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ROLE_PRESETS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Seniority</Label>
              <Select value={seniority} onValueChange={(v) => setSeniority(v as typeof seniority)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["Intern", "Junior", "Mid", "Senior", "Staff"] as const).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Number of questions</Label>
              <Select
                value={String(count)}
                onValueChange={(v) => setCount(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[3, 5, 7].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} questions
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Focus areas</Label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Badge key={t} variant="secondary" className="gap-1">
                  {t}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    aria-label={`Remove ${t}`}
                    className="ml-0.5 rounded-full hover:bg-background/40"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="Add a topic, then press Enter"
                maxLength={40}
              />
              <Button type="button" variant="secondary" onClick={() => addTag(tagInput)}>
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {TAG_PRESETS.filter((t) => !tags.includes(t)).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => addTag(t)}
                  className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                >
                  + {t}
                </button>
              ))}
            </div>
          </div>

          <Button
            className="w-full"
            size="lg"
            disabled={mut.isPending || tags.length === 0 || role.trim().length < 2}
            onClick={() => mut.mutate()}
          >
            {mut.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating questions…
              </>
            ) : (
              "Generate questions"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
