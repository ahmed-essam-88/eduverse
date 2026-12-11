import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { Badge, EmptyState, PageHeader, ScorePill } from "@/components/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  const lang = await getLang();
  const user = await requireUser();
  if (user.role !== "student") redirect(homeFor(user.role));
  const rows = await q<{ id: string; title: string; course_id: string; course_title: string; due_at: string | null; max_points: number; status: string | null; grade: number | null; submitted_at: string | null }>(
    `SELECT a.id, a.title, a.course_id, c.title AS course_title, a.due_at, a.max_points, s.status, s.grade, s.submitted_at
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = ?
     LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = ?
     ORDER BY (s.id IS NOT NULL), a.due_at IS NULL, a.due_at ASC`,
    [user.id, user.id]
  );

  return (
    <div>
      <PageHeader title={t(lang, "Assignments", "الواجبات")} subtitle={t(lang, "Everything your instructors have set, with your real submission status.", "كل اللي المدرّسين طلبوه، مع حالة تسليمك الحقيقية.")} />
      {!rows.length ? <EmptyState title={t(lang, "No assignments yet", "مفيش واجبات لسه")} body={t(lang, "Assignments appear here once you enrol in a course that has them.", "الواجبات بتظهر هنا لما تسجل في كورس فيه واجبات.")} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t(lang, "Assignment", "الواجب")}</th><th>{t(lang, "Course", "الكورس")}</th><th>{t(lang, "Due", "آخر ميعاد")}</th><th>{t(lang, "Status", "الحالة")}</th><th>{t(lang, "Grade", "الدرجة")}</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="font-medium text-ink">{row.title}</td>
                  <td>{row.course_title}</td>
                  <td>{formatDate(row.due_at)}</td>
                  <td>
                    {row.status === "graded" ? <Badge tone="green">{t(lang, "Graded", "اتصحح")}</Badge> : row.status === "submitted" ? <Badge tone="amber">{t(lang, "Submitted", "اتسلّم")}</Badge> : <Badge tone="slate">{t(lang, "Not submitted", "ما تسلّمش")}</Badge>}
                  </td>
                  <td>{row.grade !== null ? <ScorePill score={row.grade} max={row.max_points} /> : "—"}</td>
                  <td className="text-right"><Link href={`/learn/${row.course_id}/assignment/${row.id}`} className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Open", "افتح")}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
