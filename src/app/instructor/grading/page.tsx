import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { gradeShortAnswerAction, gradeSubmissionAction } from "@/app/actions";
import { formatDateTime, truncate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Grading" };

export default async function GradingPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  if (user.role !== "instructor" && user.role !== "super_admin") redirect("/dashboard?error=forbidden");

  const scope = user.role === "super_admin" ? "" : "AND c.instructor_id = ?";
  const args = user.role === "super_admin" ? [] : [user.id];

  const submissions = await q<{ id: string; content: string | null; file_url: string | null; submitted_at: string; title: string; max_points: number; course_id: string; student: string; assignment_id: string }>(
    `SELECT s.id, s.content, s.file_url, s.submitted_at, a.title, a.max_points, a.course_id, u.name AS student, a.id AS assignment_id
     FROM submissions s JOIN assignments a ON a.id = s.assignment_id JOIN courses c ON c.id = a.course_id JOIN users u ON u.id = s.user_id
     WHERE s.status = 'submitted' ${scope} ORDER BY s.submitted_at ASC LIMIT 30`, args
  );

  const answers = await q<{ id: string; answer: string | null; prompt: string; points: number; attempt_id: string; student: string; quiz_title: string; course_id: string }>(
    `SELECT ans.id, ans.answer, qq.prompt, qq.points, at.id AS attempt_id, u.name AS student, qz.title AS quiz_title, qz.course_id
     FROM quiz_answers ans JOIN quiz_attempts at ON at.id = ans.attempt_id JOIN questions qq ON qq.id = ans.question_id
     JOIN quizzes qz ON qz.id = at.quiz_id JOIN courses c ON c.id = qz.course_id JOIN users u ON u.id = at.user_id
     WHERE ans.points_awarded IS NULL AND ans.answer IS NOT NULL AND ans.answer <> '' ${scope} ORDER BY at.submitted_at ASC LIMIT 30`, args
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Grading" subtitle="Submitted work and written quiz answers waiting for a human decision." />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Grade saved and the student was notified.</p> : null}

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold"><ClipboardList className="h-4 w-4" /> Assignments to grade</h2>
          <Badge tone={submissions.length ? "amber" : "green"}>{submissions.length} waiting</Badge>
        </div>
        <div className="divide-y divide-slate-100">
          {submissions.map((s) => (
            <div key={s.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{s.title}</p>
                  <p className="text-xs text-slate-500">{s.student} · submitted {formatDateTime(s.submitted_at)} · {s.max_points} points</p>
                </div>
                <Link href={`/learn/${s.course_id}/assignment/${s.assignment_id}`} className="text-xs font-semibold text-brand-600 hover:underline">Open assignment</Link>
              </div>
              {s.content ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{truncate(s.content, 700)}</p> : null}
              {s.file_url ? <a href={s.file_url} className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline" download>Download submission file</a> : null}
              <form action={gradeSubmissionAction} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="submissionId" value={s.id} />
                <div className="w-24"><label className="label">Grade</label><input name="grade" type="number" min={0} max={s.max_points} required className="input" /></div>
                <div className="min-w-[220px] flex-1"><label className="label">Feedback</label><input name="feedback" className="input" placeholder="Specific, actionable feedback" /></div>
                <button className="btn-primary btn-sm"><CheckCircle2 className="h-4 w-4" /> Save grade</button>
              </form>
            </div>
          ))}
          {!submissions.length ? <p className="p-5 text-sm text-slate-500">Nothing waiting. Every assignment is graded.</p> : null}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-base font-bold">Written quiz answers</h2>
          <Badge tone={answers.length ? "amber" : "green"}>{answers.length} waiting</Badge>
        </div>
        <div className="divide-y divide-slate-100">
          {answers.map((a) => (
            <div key={a.id} className="p-5">
              <p className="text-sm font-semibold text-ink">{a.prompt}</p>
              <p className="text-xs text-slate-500">{a.student} · {a.quiz_title} · {a.points} points</p>
              <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{a.answer}</p>
              <form action={gradeShortAnswerAction} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="attemptId" value={a.attempt_id} />
                <input type="hidden" name="answerId" value={a.id} />
                <div className="w-24"><label className="label">Points</label><input name="points" type="number" min={0} max={a.points} required className="input" /></div>
                <div className="min-w-[220px] flex-1"><label className="label">Feedback</label><input name="feedback" className="input" /></div>
                <button className="btn-primary btn-sm">Save</button>
              </form>
            </div>
          ))}
          {!answers.length ? <p className="p-5 text-sm text-slate-500">No written answers waiting.</p> : null}
        </div>
      </Card>
    </div>
  );
}
