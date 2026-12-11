import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { Badge, EmptyState, PageHeader, ProgressBar } from "@/components/ui";
import { pct } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "My courses" };

export default async function MyCoursesPage() {
  const lang = await getLang();
  const user = await requireUser();
  if (user.role !== "student") redirect(homeFor(user.role));
  const courses = await q<{ id: string; title: string; subtitle: string | null; status: string; completed: number; total: number; next_lesson: string | null; instructor_name: string | null }>(
    `SELECT c.id, c.title, c.subtitle, e.status,
       (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = ? AND lp.course_id = c.id AND lp.completed_at IS NOT NULL) AS completed,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS total,
       (SELECT l.id FROM lessons l LEFT JOIN lesson_progress lp2 ON lp2.lesson_id = l.id AND lp2.user_id = ?
          WHERE l.course_id = c.id AND lp2.completed_at IS NULL ORDER BY l.position LIMIT 1) AS next_lesson,
       u.name AS instructor_name
     FROM enrollments e JOIN courses c ON c.id = e.course_id LEFT JOIN users u ON u.id = c.instructor_id
     WHERE e.user_id = ? AND e.status <> 'dropped' ORDER BY e.last_activity_at DESC`,
    [user.id, user.id, user.id]
  );

  return (
    <div>
      <PageHeader title={t(lang, "My courses", "كورساتي")} subtitle={t(lang, `${courses.length} course${courses.length === 1 ? "" : "s"} in your learning plan.`, `${courses.length} كورس في خطة تعلّمك.`)} action={<Link href="/courses" className="btn-ghost btn-sm">{t(lang, "Find more courses", "لاقي كورسات تانية")}</Link>} />
      {!courses.length ? (
        <EmptyState title={t(lang, "No courses yet", "مفيش كورسات لسه")} body={t(lang, "Enrol in a course from the catalogue to see it here.", "سجّل في كورس من الكتالوج عشان يظهر هنا.")} action={<Link href="/courses" className="btn-primary btn-sm">{t(lang, "Browse courses", "اتفرج على الكورسات")}</Link>} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {courses.map((course) => {
            const percent = pct(course.completed, course.total);
            return (
              <div key={course.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-ink">{course.title}</h2>
                    <p className="mt-1 text-xs text-slate-500">{course.instructor_name} · {course.total} {t(lang, "lessons", "درس")}</p>
                  </div>
                  <Badge tone={course.status === "completed" ? "green" : "brand"}>{course.status === "completed" ? t(lang, "Completed", "مكتمل") : t(lang, "In progress", "شغال عليه")}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-500">{course.subtitle}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>{course.completed}/{course.total} {t(lang, "lessons", "درس")}</span><span>{percent}%</span></div>
                <ProgressBar value={percent} className="mt-2" tone={percent === 100 ? "green" : "brand"} />
                <div className="mt-4 flex gap-2">
                  <Link href={`/learn/${course.id}${course.next_lesson ? `?lesson=${course.next_lesson}` : ""}`} className="btn-primary btn-sm">{percent === 100 ? t(lang, "Review course", "راجع الكورس") : t(lang, "Continue", "كمّل")}</Link>
                  <Link href={`/learn/${course.id}`} className="btn-ghost btn-sm">{t(lang, "All lessons", "كل الدروس")}</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
