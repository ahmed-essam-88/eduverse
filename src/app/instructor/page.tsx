import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { BookOpen, ClipboardList, TrendingUp, Users } from "lucide-react";
import { q, count } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { formatDate, pct } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instructor overview" };

export default async function InstructorOverview() {
  const lang = await getLang();
  const user = await requireUser();
  const courses = await q<{ id: string; title: string; status: string; students: number; lessons: number; completed: number }>(
    `SELECT c.id, c.title, c.status,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'completed') AS completed
     FROM courses c WHERE c.instructor_id = ? ORDER BY c.updated_at DESC`,
    [user.id]
  );
  const courseIds = courses.map((c) => c.id);
  const students = courses.reduce((sum, c) => sum + Number(c.students), 0);
  const marks = courseIds.map(() => "?").join(",");
  const pending = courseIds.length
    ? await count(`SELECT COUNT(*) AS n FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.course_id IN (${marks}) AND s.status = 'submitted'`, courseIds)
    : 0;
  const pendingAnswers = courseIds.length
    ? await count(
        `SELECT COUNT(*) AS n FROM quiz_answers ans JOIN quiz_attempts at ON at.id = ans.attempt_id JOIN quizzes qz ON qz.id = at.quiz_id
         WHERE qz.course_id IN (${marks}) AND ans.points_awarded IS NULL`,
        courseIds
      )
    : 0;
  const avg = courseIds.length
    ? await q<{ avg: number | null }>(
        `SELECT AVG(CAST(score AS REAL) / max_score * 100) AS avg FROM quiz_attempts
         WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id IN (${marks})) AND max_score > 0 AND status IN ('submitted','graded')`,
        courseIds
      )
    : [{ avg: null }];

  const recent = courseIds.length
    ? await q<{ id: string; course_id: string; course_title: string; name: string; enrolled_at: string; status: string }>(
        `SELECT e.id, e.course_id, c.title AS course_title, u.name, e.enrolled_at, e.status
         FROM enrollments e JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.user_id
         WHERE e.course_id IN (${marks}) ORDER BY e.enrolled_at DESC LIMIT 8`,
        courseIds
      )
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Instructor overview", "نظرة عامة للمدرّب")} subtitle={t(lang, "Real numbers from your courses.", "أرقام حقيقية من كورساتك.")} action={<Link href="/instructor/courses/new" className="btn-primary btn-sm">{t(lang, "New course", "كورس جديد")}</Link>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t(lang, "Courses", "الكورسات")} value={courses.length} icon={<BookOpen className="h-4 w-4" />} hint={t(lang, `${courses.filter((c) => c.status === "published").length} published`, `${courses.filter((c) => c.status === "published").length} منشور`)} />
        <Stat label={t(lang, "Students enrolled", "طلاب مسجلين")} value={students} icon={<Users className="h-4 w-4" />} />
        <Stat label={t(lang, "Average quiz score", "متوسط درجة الاختبارات")} value={avg[0]?.avg ? `${Math.round(Number(avg[0].avg))}%` : "—"} icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label={t(lang, "Work to grade", "شغل للتصحيح")} value={pending + pendingAnswers} icon={<ClipboardList className="h-4 w-4" />} hint={t(lang, `${pending} assignments · ${pendingAnswers} written answers`, `${pending} واجب · ${pendingAnswers} إجابة مكتوبة`)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <h2 className="text-base font-bold">{t(lang, "Your courses", "كورساتك")}</h2>
            <Link href="/instructor/courses" className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Manage all", "إدارة الكل")}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {courses.slice(0, 5).map((course) => (
              <div key={course.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="text-sm font-semibold text-ink">{course.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{course.students} students · {course.lessons} lessons · {pct(Number(course.completed), Number(course.students) || 1)}% completed</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={course.status === "published" ? "green" : "amber"}>{course.status}</Badge>
                  <Link href={`/instructor/courses/${course.id}`} className="btn-ghost btn-sm">{t(lang, "Edit", "تعديل")}</Link>
                </div>
              </div>
            ))}
            {!courses.length ? <div className="p-5"><EmptyState title={t(lang, "No courses yet", "مفيش كورسات لسه")} body={t(lang, "Create your first course and add lessons.", "إنشاء كورسك الأول وضيف دروس.")} action={<Link href="/instructor/courses/new" className="btn-primary btn-sm">{t(lang, "Create a course", "إنشاء كورس")}</Link>} /></div> : null}
          </div>
        </Card>

        <Card>
          <div className="border-b border-slate-100 p-5"><h2 className="text-base font-bold">{t(lang, "Recent enrolments", "آخر التسجيلات")}</h2></div>
          <ul className="divide-y divide-slate-100">
            {recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{r.name}</p>
                  <p className="truncate text-xs text-slate-500">{r.course_title}</p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">{formatDate(r.enrolled_at)}</span>
              </li>
            ))}
            {!recent.length ? <li className="p-4 text-sm text-slate-500">{t(lang, "No enrolments yet.", "مفيش تسجيلات لسه.")}</li> : null}
          </ul>
        </Card>
      </div>
    </div>
  );
}
