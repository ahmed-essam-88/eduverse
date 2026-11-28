import Link from "next/link";
import { Plus } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "My courses" };

export default async function InstructorCoursesPage() {
  const user = await requireUser();
  const courses = await q<{ id: string; title: string; status: string; updated_at: string; students: number; lessons: number }>(
    `SELECT c.id, c.title, c.status, c.updated_at,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons
     FROM courses c WHERE c.instructor_id = ? ORDER BY c.updated_at DESC`, [user.id]
  );
  return (
    <div>
      <PageHeader title="My courses" subtitle="Create, edit and publish your courses." action={<Link href="/instructor/courses/new" className="btn-primary btn-sm"><Plus className="h-4 w-4" /> New course</Link>} />
      {!courses.length ? (
        <EmptyState title="No courses yet" body="Your first course starts with a title and a short description." action={<Link href="/instructor/courses/new" className="btn-primary btn-sm">Create a course</Link>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Course</th><th>Status</th><th>Lessons</th><th>Students</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium text-ink">{c.title}</td>
                  <td><Badge tone={c.status === "published" ? "green" : "amber"}>{c.status}</Badge></td>
                  <td>{c.lessons}</td>
                  <td>{c.students}</td>
                  <td>{formatDate(c.updated_at)}</td>
                  <td className="text-right"><Link href={`/instructor/courses/${c.id}`} className="text-xs font-semibold text-brand-600 hover:underline">Manage</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
