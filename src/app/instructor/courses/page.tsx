import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Plus } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "My courses" };

export default async function InstructorCoursesPage() {
  const lang = await getLang();
  const user = await requireUser();
  const courses = await q<{ id: string; title: string; status: string; updated_at: string; students: number; lessons: number }>(
    `SELECT c.id, c.title, c.status, c.updated_at,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons
     FROM courses c WHERE c.instructor_id = ? ORDER BY c.updated_at DESC`, [user.id]
  );
  return (
    <div>
      <PageHeader title={t(lang, "My courses", "كورساتي")} subtitle={t(lang, "Create, edit and publish your courses.", "أنشئ كورساتك وعدّلها وانشرها.")} action={<Link href="/instructor/courses/new" className="btn-primary btn-sm"><Plus className="h-4 w-4" /> {t(lang, "New course", "كورس جديد")}</Link>} />
      {!courses.length ? (
        <EmptyState title={t(lang, "No courses yet", "مفيش كورسات لسه")} body={t(lang, "Your first course starts with a title and a short description.", "كورسك الأول بيبدأ بعنوان ووصف قصير.")} action={<Link href="/instructor/courses/new" className="btn-primary btn-sm">{t(lang, "Create a course", "إنشاء كورس")}</Link>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t(lang, "Course", "الكورس")}</th><th>{t(lang, "Status", "الحالة")}</th><th>{t(lang, "Lessons", "الدروس")}</th><th>{t(lang, "Students", "الطلاب")}</th><th>{t(lang, "Updated", "آخر تحديث")}</th><th /></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium text-ink">{c.title}</td>
                  <td><Badge tone={c.status === "published" ? "green" : "amber"}>{c.status}</Badge></td>
                  <td>{c.lessons}</td>
                  <td>{c.students}</td>
                  <td>{formatDate(c.updated_at)}</td>
                  <td className="text-right"><Link href={`/instructor/courses/${c.id}`} className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Manage", "إدارة")}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
