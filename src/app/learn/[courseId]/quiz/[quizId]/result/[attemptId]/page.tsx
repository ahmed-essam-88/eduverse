import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card } from "@/components/ui";
import { canManageCourse, getCourseById } from "@/lib/course";
import { formatDateTime, parseJson } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function QuizResultPage({ params }: { params: Promise<{ courseId: string; quizId: string; attemptId: string }> }) {
  const lang = await getLang();
  const { courseId, quizId, attemptId } = await params;
  const user = await requireUser();
  const course = await getCourseById(courseId);
  if (!course) notFound();
  const attempt = await q1<{ id: string; user_id: string; score: number | null; max_score: number | null; status: string; started_at: string; submitted_at: string | null; focus_loss_count: number; quiz_title: string; pass_score: number }>(
    `SELECT a.id, a.user_id, a.score, a.max_score, a.status, a.started_at, a.submitted_at, a.focus_loss_count, qz.title AS quiz_title, qz.pass_score
     FROM quiz_attempts a JOIN quizzes qz ON qz.id = a.quiz_id WHERE a.id = ? AND a.quiz_id = ?`, [attemptId, quizId]
  );
  if (!attempt) notFound();
  if (attempt.user_id !== user.id && !canManageCourse(user, course)) notFound();

  const answers = await q<{ id: string; question_id: string; answer: string | null; is_correct: number | null; points_awarded: number | null; feedback: string | null; prompt: string; type: string; options: string; correct_answer: string | null; explanation: string | null; points: number; position: number }>(
    `SELECT ans.id, ans.question_id, ans.answer, ans.is_correct, ans.points_awarded, ans.feedback,
            qq.prompt, qq.type, qq.options, qq.correct_answer, qq.explanation, qq.points, qq.position
     FROM quiz_answers ans JOIN questions qq ON qq.id = ans.question_id
     WHERE ans.attempt_id = ? ORDER BY qq.position`, [attemptId]
  );
  const percent = attempt.max_score ? Math.round(((attempt.score ?? 0) / attempt.max_score) * 100) : 0;
  const passed = percent >= attempt.pass_score;
  const pending = answers.some((a) => a.points_awarded === null);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href={`/learn/${courseId}/quiz/${quizId}`} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t(lang, "Back to quiz", "رجوع للاختبار")}</Link>

      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{attempt.quiz_title}</p>
            <p className="mt-1 text-3xl font-bold">{percent}%</p>
            <p className="text-sm text-slate-500">{attempt.score ?? 0} of {attempt.max_score ?? 0} points</p>
          </div>
          <Badge tone={pending ? "amber" : passed ? "green" : "red"}>{pending ? "Awaiting manual grading" : passed ? "Passed" : "Not passed"}</Badge>
        </div>
        <div className="mt-4 grid gap-3 text-xs text-slate-500 sm:grid-cols-3">
          <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Started {formatDateTime(attempt.started_at)}</p>
          <p>Submitted {formatDateTime(attempt.submitted_at)}</p>
          <p>Focus-loss events recorded: {attempt.focus_loss_count}</p>
        </div>
      </Card>

      <div className="mt-6 space-y-4">
        {answers.map((answer) => {
          const correct = answer.is_correct === 1;
          const options = parseJson<string[]>(answer.options, []);
          return (
            <Card key={answer.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-ink">{answer.position}. {answer.prompt}</p>
                {answer.points_awarded === null ? <Badge tone="amber">{t(lang, "Pending", "قيد الانتظار")}</Badge> : correct ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <XCircle className="h-5 w-5 text-red-500" />}
              </div>
              <div className="mt-3 space-y-1.5 text-sm">
                <p className="text-slate-600"><span className="font-semibold text-slate-500">{t(lang, "Your answer:", "إجابتك:")}</span> {answer.answer || "—"}</p>
                {answer.type !== "short_answer" ? <p className="text-slate-600"><span className="font-semibold text-slate-500">{t(lang, "Correct answer:", "الإجابة الصحيحة:")}</span> {answer.correct_answer}</p> : null}
                {answer.feedback ? <p className="rounded-lg bg-slate-50 p-2 text-slate-600"><span className="font-semibold">{t(lang, "Instructor feedback:", "ملاحظات المدرّب:")}</span> {answer.feedback}</p> : null}
                {answer.explanation ? <p className="rounded-lg bg-brand-50/60 p-2 text-slate-700"><span className="font-semibold">{t(lang, "Why:", "السبب:")}</span> {answer.explanation}</p> : null}
                {options.length && answer.type === "mcq" ? <p className="text-xs text-slate-400">Options: {options.join(" · ")}</p> : null}
              </div>
              <p className="mt-2 text-xs text-slate-400">{answer.points_awarded ?? 0} / {answer.points} points</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
