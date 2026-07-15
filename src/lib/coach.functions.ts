import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { createLovableAiGatewayProvider, CHAT_MODEL } from "./ai-gateway.server";

const SENIORITIES = ["Intern", "Junior", "Mid", "Senior", "Staff"] as const;

function getGateway() {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("AI service is not configured");
  return createLovableAiGatewayProvider(key);
}

function humanizeGatewayError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b|rate/i.test(msg)) return "AI is rate-limited right now. Please try again in a moment.";
  if (/\b402\b|credit|payment/i.test(msg))
    return "AI credits are exhausted for this workspace. Add credits in Lovable settings.";
  return "The AI coach is temporarily unavailable. Please try again.";
}

/* ---------------- Generate questions ---------------- */

const StartSchema = z.object({
  role: z.string().trim().min(2).max(80),
  seniority: z.enum(SENIORITIES),
  focus_tags: z.array(z.string().trim().min(1).max(40)).min(1).max(6),
  count: z.number().int().min(3).max(8).default(5),
});

const QuestionSchema = z.object({
  questions: z.array(
    z.object({
      prompt: z.string(),
      topic: z.string(),
      difficulty: z.string(),
    }),
  ),
});

export const startSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => StartSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Soft daily cap
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= 20) throw new Error("Daily session limit reached. Come back tomorrow.");

    const gateway = getGateway();
    const prompt = `You are a senior technical interviewer for the role: "${data.role}" at ${data.seniority} level.
Focus areas: ${data.focus_tags.join(", ")}.
Generate ${data.count} interview questions that are specific, realistic, and calibrated to this level (not trivia).
Mix conceptual, applied, and scenario questions. Each question should be answerable in 2-5 minutes of writing.
For each question return:
- prompt: the question text (concise, no numbering)
- topic: a short tag (2-4 words) from the focus areas or a closely related one
- difficulty: one of "easy" | "medium" | "hard"
Return valid JSON only.`;

    let questions: z.infer<typeof QuestionSchema>["questions"];
    try {
      const { output } = await generateText({
        model: gateway(CHAT_MODEL),
        output: Output.object({ schema: QuestionSchema }),
        prompt,
      });
      questions = output.questions.slice(0, data.count);
    } catch (err) {
      if (NoObjectGeneratedError.isInstance(err)) {
        throw new Error("The AI returned an unexpected format. Please retry.");
      }
      throw new Error(humanizeGatewayError(err));
    }

    const { data: session, error: sErr } = await supabase
      .from("sessions")
      .insert({
        user_id: userId,
        role: data.role,
        seniority: data.seniority,
        focus_tags: data.focus_tags,
        status: "active",
      })
      .select("id")
      .single();
    if (sErr || !session) throw new Error(sErr?.message ?? "Failed to create session");

    const rows = questions.map((q, i) => ({
      session_id: session.id,
      user_id: userId,
      position: i + 1,
      prompt: q.prompt,
      topic: q.topic,
      difficulty: q.difficulty,
    }));
    const { error: qErr } = await supabase.from("questions").insert(rows);
    if (qErr) throw new Error(qErr.message);

    return { sessionId: session.id as string };
  });

/* ---------------- Submit answer ---------------- */

const AnswerSchema = z.object({
  questionId: z.string().uuid(),
  answerText: z.string().trim().min(5).max(6000),
});

const RubricSchema = z.object({
  rubric: z.object({
    correctness: z.number(),
    depth: z.number(),
    clarity: z.number(),
    structure: z.number(),
  }),
  overall: z.number(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  model_answer: z.string(),
});

export const submitAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => AnswerSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: q, error: qErr } = await supabase
      .from("questions")
      .select("id, prompt, topic, difficulty, session_id, sessions!inner(role, seniority)")
      .eq("id", data.questionId)
      .single();
    if (qErr || !q) throw new Error("Question not found");

    // Prevent duplicate submissions
    const { data: existing } = await supabase
      .from("answers")
      .select("id")
      .eq("question_id", data.questionId)
      .maybeSingle();
    if (existing) throw new Error("This question was already answered.");

    const session = (q as unknown as { sessions: { role: string; seniority: string } }).sessions;
    const gateway = getGateway();
    const prompt = `You are a strict but constructive interview evaluator for a ${session.seniority} ${session.role} role.

Question topic: ${q.topic}
Question: ${q.prompt}

Candidate's answer:
"""
${data.answerText}
"""

Evaluate rigorously on a 0-10 scale (integers or halves) across these dimensions:
- correctness: factual and technical accuracy
- depth: nuance, tradeoffs, and beyond-surface reasoning
- clarity: readability, precision of language
- structure: organization and flow

Also produce:
- overall: 0-10 weighted score (round to 1 decimal)
- strengths: 2-4 short bullet points (each under 120 chars)
- gaps: 2-4 short bullet points on what's missing or wrong
- model_answer: a compact ideal answer (150-300 words), markdown allowed

Return valid JSON only.`;

    let evalData: z.infer<typeof RubricSchema>;
    try {
      const { output } = await generateText({
        model: gateway(CHAT_MODEL),
        output: Output.object({ schema: RubricSchema }),
        prompt,
      });
      evalData = output;
    } catch (err) {
      if (NoObjectGeneratedError.isInstance(err)) {
        throw new Error("The AI returned an unexpected format. Please retry.");
      }
      throw new Error(humanizeGatewayError(err));
    }

    const clamp = (n: number) => Math.max(0, Math.min(10, Number(n) || 0));
    const rubric = {
      correctness: clamp(evalData.rubric.correctness),
      depth: clamp(evalData.rubric.depth),
      clarity: clamp(evalData.rubric.clarity),
      structure: clamp(evalData.rubric.structure),
    };
    const overall = clamp(evalData.overall);

    const { error: aErr } = await supabase.from("answers").insert({
      question_id: q.id,
      session_id: q.session_id,
      user_id: userId,
      answer_text: data.answerText,
      rubric,
      overall,
      strengths: evalData.strengths.slice(0, 6),
      gaps: evalData.gaps.slice(0, 6),
      model_answer: evalData.model_answer,
    });
    if (aErr) throw new Error(aErr.message);

    return { ok: true as const };
  });

/* ---------------- Finalize session ---------------- */

const FinalizeSchema = z.object({ sessionId: z.string().uuid() });

export const finalizeSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => FinalizeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: answers } = await supabase
      .from("answers")
      .select("overall")
      .eq("session_id", data.sessionId)
      .eq("user_id", userId);
    const scores = (answers ?? []).map((a) => Number(a.overall) || 0);
    const overall = scores.length ? scores.reduce((s, n) => s + n, 0) / scores.length : 0;

    const { error } = await supabase
      .from("sessions")
      .update({
        status: "completed",
        overall_score: Math.round(overall * 10) / 10,
        completed_at: new Date().toISOString(),
      })
      .eq("id", data.sessionId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true as const, overall };
  });

/* ---------------- Reads ---------------- */

export const getSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ sessionId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: session, error } = await supabase
      .from("sessions")
      .select("*")
      .eq("id", data.sessionId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!session) throw new Error("Session not found");

    const { data: questions } = await supabase
      .from("questions")
      .select("*")
      .eq("session_id", data.sessionId)
      .order("position", { ascending: true });

    const { data: answers } = await supabase
      .from("answers")
      .select("*")
      .eq("session_id", data.sessionId);

    return { session, questions: questions ?? [], answers: answers ?? [] };
  });

export const listSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("sessions")
      .select("id, role, seniority, focus_tags, status, overall_score, created_at, completed_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: sessions } = await supabase
      .from("sessions")
      .select("id, role, seniority, overall_score, status, created_at, focus_tags")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    const { data: answers } = await supabase
      .from("answers")
      .select("rubric, overall, gaps, created_at, questions!inner(topic)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);

    // Weakest topics by average score
    const byTopic = new Map<string, { total: number; n: number }>();
    for (const a of answers ?? []) {
      const topic = (a as unknown as { questions: { topic: string | null } }).questions?.topic;
      if (!topic) continue;
      const cur = byTopic.get(topic) ?? { total: 0, n: 0 };
      cur.total += Number(a.overall) || 0;
      cur.n += 1;
      byTopic.set(topic, cur);
    }
    const weakTopics = Array.from(byTopic.entries())
      .filter(([, v]) => v.n >= 1)
      .map(([topic, v]) => ({ topic, avg: v.total / v.n, samples: v.n }))
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 5);

    // Average rubric across last 20 answers
    const recent = (answers ?? []).slice(0, 20);
    const rubricAvg = { correctness: 0, depth: 0, clarity: 0, structure: 0 };
    if (recent.length) {
      for (const a of recent) {
        const r = (a.rubric ?? {}) as Record<string, number>;
        rubricAvg.correctness += Number(r.correctness) || 0;
        rubricAvg.depth += Number(r.depth) || 0;
        rubricAvg.clarity += Number(r.clarity) || 0;
        rubricAvg.structure += Number(r.structure) || 0;
      }
      rubricAvg.correctness /= recent.length;
      rubricAvg.depth /= recent.length;
      rubricAvg.clarity /= recent.length;
      rubricAvg.structure /= recent.length;
    }

    const completedSessions = (sessions ?? []).filter((s) => s.status === "completed");
    const avgScore = completedSessions.length
      ? completedSessions.reduce((s, x) => s + (Number(x.overall_score) || 0), 0) /
        completedSessions.length
      : 0;

    return {
      sessions: sessions ?? [],
      weakTopics,
      rubricAvg,
      stats: {
        totalSessions: sessions?.length ?? 0,
        completed: completedSessions.length,
        totalAnswers: answers?.length ?? 0,
        avgScore: Math.round(avgScore * 10) / 10,
      },
    };
  });
