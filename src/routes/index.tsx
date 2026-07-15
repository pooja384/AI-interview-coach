import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, Brain, Target, TrendingUp, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="container-page flex items-center justify-between py-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-lg">Loom</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground">
            Sign in
          </Link>
          <Button asChild size="sm">
            <Link to="/auth">Get started</Link>
          </Button>
        </nav>
      </header>

      <main className="container-page">
        <section className="py-20 sm:py-28">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Personalized AI interview practice
            </div>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Practice interviews with a coach that actually{" "}
              <span className="text-primary">reads your answers.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              Loom generates questions tailored to the role and level you're targeting, evaluates
              each answer against a real rubric, and shows you exactly what to work on next — before
              your next interview.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/auth">
                  Start practicing free <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <span className="text-sm text-muted-foreground">No card. 20 sessions / day.</span>
            </div>
          </div>
        </section>

        <section className="grid gap-6 pb-24 sm:grid-cols-3">
          {[
            {
              icon: Target,
              title: "Calibrated to you",
              body: "Pick your target role, level, and focus areas. Questions are shaped to that shape — not a generic bank.",
            },
            {
              icon: Brain,
              title: "Rubric-scored feedback",
              body: "Every answer is scored across correctness, depth, clarity, and structure — with strengths, gaps, and a model answer.",
            },
            {
              icon: TrendingUp,
              title: "See what to fix",
              body: "Your dashboard surfaces the topics dragging your score down and suggests exactly what to practice next.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
            >
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-8 text-sm text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} Loom. Built with Lovable.</span>
          <span>An AI interview coach demo.</span>
        </div>
      </footer>
    </div>
  );
}
