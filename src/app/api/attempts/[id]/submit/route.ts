import { NextResponse } from "next/server";
import { q, q1 } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { gradeAnswers, type GradableQuestion, type SubmittedAnswer } from "@/lib/grading";
import { syncCompletion } from "@/lib/course";
import { parseJson } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in to submit an attempt." }, { status: 401 });
  const { id } = await params;
  const attempt = await q1<{ id: string; quiz_id: string; user_id: string; status: string; course_id: string }>(
    "SELECT a.id, a.quiz_id, a.user_id, a.status, qz.course_id FROM quiz_attempts a JOIN quizzes qz ON qz.id = a.quiz_id WHERE a.id = ?", [id]
  );
  if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  if (attempt.user_id !== user.id) return NextResponse.json({ error: "This attempt belongs to another user." }, { status: 403 });
  if (attempt.status !== "in_progress") return NextResponse.json({ error: "This attempt was already submitted." }, { status: 409 });

  const body = await req.json().catch(() => null);
  const incoming = Array.isArray(body?.answers) ? body.answers : [];
  const focusLossCount = Math.max(0, Math.min(999, Number(body?.focusLossCount ?? 0)));

  const questions = await q<{ id: string; type: string; points: number; correct_answer: string | null; options: string }>(
    "SELECT id, type, points, correct_answer, options FROM questions WHERE quiz_id = ?", [attempt.quiz_id]
  );
  const gradable: GradableQuestion[] = questions.map((qq) => ({
    id: qq.id,
    type: qq.type as GradableQuestion["type"],
    points: Number(qq.points),
    correct_answer: qq.correct_answer,
    options: parseJson<string[]>(qq.options, [])
  }));
  const answers: SubmittedAnswer[] = gradable.map((qq) => {
    const match = incoming.find((a: { questionId?: string }) => a?.questionId === qq.id);
    const value = match?.answer;
    return { questionId: qq.id, answer: typeof value === "string" && value.trim() ? value.trim().slice(0, 5000) : null };
  });

  const summary = gradeAnswers(gradable, answers);
  const now = new Date().toISOString();
  for (const result of summary.results) {
    const answer = answers.find((a) => a.questionId === result.questionId)?.answer ?? null;
    await q("INSERT INTO quiz_answers (id, attempt_id, question_id, answer, is_correct, points_awarded) VALUES (?,?,?,?,?,?)", [
      crypto.randomUUID(), id, result.questionId, answer, result.isCorrect === null ? null : result.isCorrect ? 1 : 0, result.needsManual ? null : result.points
    ]);
  }
  await q("UPDATE quiz_attempts SET submitted_at = ?, score = ?, max_score = ?, status = ?, focus_loss_count = ?, graded_at = ? WHERE id = ?", [
    now, summary.score, summary.maxScore, summary.needsManual ? "submitted" : "graded", focusLossCount, summary.needsManual ? null : now, id
  ]);
  if (!summary.needsManual) await syncCompletion(user.id, attempt.course_id);

  return NextResponse.json({
    attemptId: id,
    score: summary.score,
    maxScore: summary.maxScore,
    percentage: summary.percentage,
    needsManualGrading: summary.needsManual,
    redirect: `/learn/${attempt.course_id}/quiz/${attempt.quiz_id}/result/${id}`
  });
}
