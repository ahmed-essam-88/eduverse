import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { q1 } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCourseById, isEnrolled } from "@/lib/course";
import { Badge, Card } from "@/components/ui";
import { UploadField } from "@/components/UploadField";
import { submitAssignmentAction } from "@/app/actions";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AssignmentPage({ params, searchParams }: { params: Promise<{ courseId: string; assignmentId: string }>; searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const lang = await getLang();
  const { courseId, assignmentId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const course = await getCourseById(courseId);
  if (!course) notFound();
  if (!(await isEnrolled(user.id, courseId))) redirect(`/courses/${course.slug}`);
  const assignment = await q1<{ id: string; title: string; description: string | null; due_at: string | null; max_points: number; allow_file: number }>(
    "SELECT id, title, description, due_at, max_points, allow_file FROM assignments WHERE id = ? AND course_id = ?", [assignmentId, courseId]
  );
  if (!assignment) notFound();
  const submission = await q1<{ id: string; content: string | null; file_url: string | null; status: string; grade: number | null; feedback: string | null; submitted_at: string; graded_at: string | null }>(
    "SELECT id, content, file_url, status, grade, feedback, submitted_at, graded_at FROM submissions WHERE assignment_id = ? AND user_id = ?", [assignmentId, user.id]
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href={`/learn/${courseId}`} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t(lang, "Back to course", "رجوع للكورس")}</Link>
      {sp.submitted ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "Submission saved. Your instructor will grade it.", "التسليم اتحفظ. المدرّب هيصححه.")}</p> : null}
      {sp.error ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{sp.error}</p> : null}

      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{course.title}</p>
            <h1 className="mt-1 text-2xl font-bold">{assignment.title}</h1>
            <p className="mt-1 text-sm text-slate-500">Due {formatDate(assignment.due_at)} · {assignment.max_points} points</p>
          </div>
          {submission ? <Badge tone={submission.status === "graded" ? "green" : "amber"}>{submission.status}</Badge> : <Badge tone="slate">{t(lang, "Not submitted", "لسه متسلّمش")}</Badge>}
        </div>
        <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">{assignment.description}</p>
      </Card>

      {submission ? (
        <Card className="mt-5 p-6">
          <h2 className="text-base font-bold">{t(lang, "Your submission", "تسليمك")}</h2>
          <p className="mt-1 text-xs text-slate-500">Submitted {formatDateTime(submission.submitted_at)}</p>
          {submission.content ? <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{submission.content}</p> : null}
          {submission.file_url ? <a href={submission.file_url} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:underline" download><Download className="h-4 w-4" /> {t(lang, "Download your file", "نزّل ملفك")}</a> : null}
          {submission.status === "graded" ? (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <p className="text-sm font-bold text-emerald-900">Grade: {submission.grade}/{assignment.max_points}</p>
              {submission.feedback ? <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-800">{submission.feedback}</p> : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      {submission?.status !== "graded" ? (
        <Card className="mt-5 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold"><FileText className="h-4 w-4" /> {submission ? "Replace your submission" : "Submit your work"}</h2>
          <form action={submitAssignmentAction} className="mt-4 space-y-4">
            <input type="hidden" name="assignmentId" value={assignmentId} />
            <div>
              <label className="label" htmlFor="content">{t(lang, "Your answer", "إجابتك")}</label>
              <textarea id="content" name="content" defaultValue={submission?.content ?? ""} className="input min-h-[160px]" placeholder={t(lang, "Write your answer here", "اكتب إجابتك هنا")} />
            </div>
            {assignment.allow_file ? <UploadField name="fileUrl" label={t(lang, "Or attach a file", "أو أرفق ملف")} accept=".pdf,.doc,.docx,.txt,.csv,image/*" /> : null}
            <button className="btn-primary">{submission ? "Replace submission" : "Submit assignment"}</button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
