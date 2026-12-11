import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, FileText, RefreshCw, Trophy } from "lucide-react";
import { q, q1, count } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCourseById, isEnrolled } from "@/lib/course";
import { Badge, Card } from "@/components/ui";
import { QuizPlayer, type PlayQuestion } from "@/components/QuizPlayer";
import { startAttemptAction } from "@/app/actions";
import { formatDateTime, parseJson } from "@/lib/utils";
import { seededShuffle } from "@/lib/grading";

export const dynamic = "force-dynamic";

export default async function QuizPage({ params, searchParams }: { params: Promise<{ courseId: string; quizId: string }>; searchParams: Promise<{ attempt?: string }> }) {
  const lang = await getLang();
  const { courseId, quizId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const course = await getCourseById(courseId);
  if (!course) notFound();
  if (!(await isEnrolled(user.id, courseId))) redirect(`/courses/${course.slug}`);

  const quiz = await q1<{ id: string; title: string; description: string | null; time_limit_minutes: number; pass_score: number; max_attempts: number; shuffle: number }>(
    "SELECT id, title, description, time_limit_minutes, pass_score, max_attempts, shuffle FROM quizzes WHERE id = ? AND course_id = ? AND status = 'published'",
    [quizId, courseId]
  );
  if (!quiz) notFound();

  const questions = await q<{ id: string; type: string; prompt: string; options: string; points: number; position: number }>(
    "SELECT id, type, prompt, options, points, position FROM questions WHERE quiz_id = ? ORDER BY position", [quizId]
  );
  const attempts = await q<{ id: string; score: number | null; max_score: number | null; status: string; submitted_at: string | null; started_at: string }>(
    "SELECT id, score, max_score, status, submitted_at, started_at FROM quiz_attempts WHERE quiz_id = ? AND user_id = ? ORDER BY started_at DESC", [quizId, user.id]
  );
  const maxScore = questions.reduce((sum, qq) => sum + Number(qq.points), 0);

  if (sp.attempt) {
    const attempt = attempts.find((a) => a.id === sp.attempt);
    if (!attempt || attempt.status !== "in_progress") redirect(`/learn/${courseId}/quiz/${quizId}`);
    const ordered = quiz.shuffle ? seededShuffle(questions, attempt.id) : questions;
    const play: PlayQuestion[] = ordered.map((qq) => ({
      id: qq.id,
      type: qq.type,
      prompt: qq.prompt,
      options: parseJson<string[]>(qq.options, []),
      points: Number(qq.points)
    }));
    const expiresAt = new Date(new Date(attempt.started_at).getTime() + quiz.time_limit_minutes * 60000).toISOString();
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-5 flex items-center justify-between">
          <Link href={`/learn/${courseId}`} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t(lang, "Back to course", "رجوع للكورس")}</Link>
          <Badge tone="brand">{quiz.title}</Badge>
        </div>
        <div className="mb-5 card p-5">
          <h1 className="text-xl font-bold">{quiz.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{questions.length} questions · {maxScore} points · pass mark {quiz.pass_score}% · closes at {formatDateTime(expiresAt)}</p>
        </div>
        <QuizPlayer quizId={quizId} attemptId={attempt.id} courseId={courseId} questions={play} expiresAt={expiresAt} maxScore={maxScore} />
      </div>
    );
  }

  const open = attempts.find((a) => a.status === "in_progress");
  const best = attempts
    .filter((a) => a.status !== "in_progress" && a.max_score)
    .reduce((max, a) => Math.max(max, Math.round(((a.score ?? 0) / (a.max_score ?? 1)) * 100)), 0);
  const used = await count("SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id = ? AND user_id = ?", [quizId, user.id]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href={`/learn/${courseId}`} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t(lang, "Back to course", "رجوع للكورس")}</Link>
      <Card className="mt-5 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600"><FileText className="h-5 w-5" /></span>
          <div>
            <h1 className="text-xl font-bold">{quiz.title}</h1>
            <p className="text-sm text-slate-500">{course.title}</p>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">{quiz.description}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Questions", "الأسئلة")}</dt><dd className="mt-1 text-lg font-bold">{questions.length}</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Time limit", "الوقت المحدد")}</dt><dd className="mt-1 text-lg font-bold">{quiz.time_limit_minutes}m</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Pass mark", "درجة النجاح")}</dt><dd className="mt-1 text-lg font-bold">{quiz.pass_score}%</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Attempts", "المحاولات")}</dt><dd className="mt-1 text-lg font-bold">{used}/{quiz.max_attempts}</dd></div>
        </dl>
        {best ? <p className="mt-4 flex items-center gap-2 text-sm text-emerald-700"><Trophy className="h-4 w-4" /> Your best score so far: {best}%</p> : null}
        <div className="mt-6">
          {open ? (
            <Link href={`/learn/${courseId}/quiz/${quizId}?attempt=${open.id}`} className="btn-primary">{t(lang, "Resume open attempt", "كمّل المحاولة المفتوحة")}</Link>
          ) : used >= quiz.max_attempts ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">You have used all {quiz.max_attempts} attempts for this quiz.</p>
          ) : (
            <form action={startAttemptAction}>
              <input type="hidden" name="quizId" value={quizId} />
              <button className="btn-primary"><Clock className="h-4 w-4" /> Start attempt ({quiz.time_limit_minutes} minutes)</button>
            </form>
          )}
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-500">{t(lang, "The timer starts when you begin. Leaving the exam window is recorded as a focus-loss count for integrity review; no keystrokes, camera or screen content is captured.", "الوقت بيبدأ أول ما تبدأ. الخروج من نافذة الاختبار بيتسجل كعدّاد فقدان تركيز لمراجعة النزاهة؛ مفيش تسجيل لضغطات الكيبورد أو الكاميرا أو الشاشة.")}</p>
      </Card>

      {attempts.length ? (
        <Card className="mt-6">
          <div className="border-b border-slate-100 p-5"><h2 className="text-base font-bold">{t(lang, "Your attempts", "محاولاتك")}</h2></div>
          <div className="table-wrap border-0">
            <table className="table">
              <thead><tr><th>{t(lang, "Started", "البداية")}</th><th>{t(lang, "Score", "الدرجة")}</th><th>{t(lang, "Status", "الحالة")}</th><th /></tr></thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{formatDateTime(a.started_at)}</td>
                    <td>{a.max_score ? `${Math.round(((a.score ?? 0) / a.max_score) * 100)}%` : "—"}</td>
                    <td><Badge tone={a.status === "graded" ? "green" : a.status === "submitted" ? "amber" : "slate"}>{a.status.replace("_", " ")}</Badge></td>
                    <td className="text-right">
                      {a.status !== "in_progress" ? <Link href={`/learn/${courseId}/quiz/${quizId}/result/${a.id}`} className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "View result", "اعرض النتيجة")}</Link> : <RefreshCw className="ml-auto h-3.5 w-3.5 text-slate-400" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
