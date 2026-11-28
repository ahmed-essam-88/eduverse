import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { Badge, EmptyState, PageHeader, ScorePill } from "@/components/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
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
      <PageHeader title="Assignments" subtitle="Everything your instructors have set, with your real submission status." />
      {!rows.length ? <EmptyState title="No assignments yet" body="Assignments appear here once you enrol in a course that has them." /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Assignment</th><th>Course</th><th>Due</th><th>Status</th><th>Grade</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="font-medium text-ink">{row.title}</td>
                  <td>{row.course_title}</td>
                  <td>{formatDate(row.due_at)}</td>
                  <td>
                    {row.status === "graded" ? <Badge tone="green">Graded</Badge> : row.status === "submitted" ? <Badge tone="amber">Submitted</Badge> : <Badge tone="slate">Not submitted</Badge>}
                  </td>
                  <td>{row.grade !== null ? <ScorePill score={row.grade} max={row.max_points} /> : "—"}</td>
                  <td className="text-right"><Link href={`/learn/${row.course_id}/assignment/${row.id}`} className="text-xs font-semibold text-brand-600 hover:underline">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
