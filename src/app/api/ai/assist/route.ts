import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { aiAssistSchema } from "@/lib/schemas";
import { AiUnavailableError, aiChat, buildContextBlock, buildMessages, recordUsage, retrieveCourseContext, usageToday } from "@/lib/ai";
import { canManageCourse, getCourseById, isEnrolled } from "@/lib/course";
import { audit } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in to use the AI assistant." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = aiAssistSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const input = parsed.data;

  const plan = user.plan_id
    ? await q1<{ ai_quota: number; name: string }>("SELECT ai_quota, name FROM plans WHERE id = ?", [user.plan_id])
    : await q1<{ ai_quota: number; name: string }>("SELECT ai_quota, name FROM plans WHERE slug = 'free'");
  const quota = Number(plan?.ai_quota ?? 25);
  const used = await usageToday(user.id);
  if (used >= quota) {
    return NextResponse.json({ error: `You have used today's ${quota} AI messages on the ${plan?.name ?? "Free"} plan. Your quota resets at midnight UTC.` }, { status: 429 });
  }

  let course = null;
  if (input.courseId) {
    course = await getCourseById(input.courseId);
    if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
    const allowed = canManageCourse(user, course) || (await isEnrolled(user.id, input.courseId));
    if (!allowed) return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
  }

  let context = "";
  if (input.courseId && (input.kind === "qa" || input.kind === "explain" || input.kind === "summarize" || input.kind === "practice" || input.kind === "explain_answer")) {
    const chunks = await retrieveCourseContext(input.courseId, input.prompt);
    context = buildContextBlock(chunks);
  }

  if (input.kind === "study_plan" || input.kind === "gaps") {
    const courses = await q<{ title: string; completed: number; total: number }>(
      `SELECT c.title,
         (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = ? AND lp.course_id = c.id AND lp.completed_at IS NOT NULL) AS completed,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS total
       FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.user_id = ?`,
      [user.id, user.id]
    );
    const results = await q<{ quiz: string; course: string; percent: number | null; status: string }>(
      `SELECT qz.title AS quiz, c.title AS course, CAST(a.score AS REAL) / a.max_score * 100 AS percent, a.status
       FROM quiz_attempts a JOIN quizzes qz ON qz.id = a.quiz_id JOIN courses c ON c.id = qz.course_id
       WHERE a.user_id = ? ORDER BY a.started_at DESC LIMIT 20`,
      [user.id]
    );
    context = `Student: ${user.name}\nEnrolled courses and real progress:\n${courses.map((c) => `- ${c.title}: ${c.completed}/${c.total} lessons`).join("\n") || "- none"}\nRecent quiz attempts:\n${results.map((r) => `- ${r.quiz} (${r.course}): ${r.percent !== null ? Math.round(Number(r.percent)) + "%" : "ungraded"} · ${r.status}`).join("\n") || "- none"}`;
  }

  try {
    const { content, model } = await aiChat(buildMessages(input.kind, input.prompt, context), { temperature: input.kind === "practice" ? 0.6 : 0.35 });
    await recordUsage(user.id);
    await q("INSERT INTO ai_generations (id, user_id, course_id, lesson_id, kind, prompt, output, model, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
      crypto.randomUUID(), user.id, input.courseId ?? null, input.lessonId ?? null, input.kind, input.prompt, content, model,
      input.kind === "practice" ? "pending" : "delivered", new Date().toISOString()
    ]);
    await audit(user.id, "ai.used", "course", input.courseId ?? null, { kind: input.kind });
    return NextResponse.json({ output: content, model, remaining: Math.max(0, quota - used - 1) });
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: err instanceof Error ? err.message : "AI request failed" }, { status: 500 });
  }
}
