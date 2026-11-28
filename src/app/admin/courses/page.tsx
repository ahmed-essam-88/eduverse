import Link from "next/link";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { publishCourseAction, unpublishCourseAction } from "@/app/actions";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Courses" };

export default async function AdminCoursesPage() {
  await requireUser();
  const courses = await q<{ id: string; title: string; slug: string; status: string; instructor: string | null; students: number; lessons: number; updated_at: string }>(
    `SELECT c.id, c.title, c.slug, c.status, u.name AS instructor,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons, c.updated_at
     FROM courses c LEFT JOIN users u ON u.id = c.instructor_id ORDER BY c.updated_at DESC`
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Courses" subtitle={`${courses.length} courses across the platform.`} />
      <Card>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>Course</th><th>Instructor</th><th>Status</th><th>Lessons</th><th>Students</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/courses/${c.slug}`} className="font-medium text-ink hover:text-brand-600">{c.title}</Link></td>
                  <td>{c.instructor ?? "—"}</td>
                  <td><Badge tone={c.status === "published" ? "green" : "amber"}>{c.status}</Badge></td>
                  <td>{c.lessons}</td>
                  <td>{c.students}</td>
                  <td>{formatDate(c.updated_at)}</td>
                  <td className="text-right">
                    <form action={c.status === "published" ? unpublishCourseAction : publishCourseAction}>
                      <input type="hidden" name="courseId" value={c.id} />
                      <button className="btn-ghost btn-sm">{c.status === "published" ? "Unpublish" : "Publish"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
