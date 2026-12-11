import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, BookOpen, Bell, CheckCircle2, Sparkles, TrendingUp } from "lucide-react";
import { q, count } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { Badge, Card, EmptyState, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { AiPanel } from "@/components/AiPanel";
import { markNotificationsReadAction } from "@/app/actions";
import { formatDate, pct, relativeTime } from "@/lib/utils";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function StudentDashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const lang = await getLang();
  const user = await requireUser();
  if (user.role !== "student") redirect(homeFor(user.role));

  const enrolled = await count("SELECT COUNT(*) AS n FROM enrollments WHERE user_id = ? AND status <> 'dropped'", [user.id]);
  const completedLessons = await count("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND completed_at IS NOT NULL", [user.id]);
  const certificates = await count("SELECT COUNT(*) AS n FROM certificates WHERE user_id = ? AND revoked = 0", [user.id]);
  const avg = await q<{ avg: number | null }>(
    "SELECT AVG(CAST(score AS REAL) / max_score * 100) AS avg FROM quiz_attempts WHERE user_id = ? AND status IN ('submitted','graded') AND max_score > 0",
    [user.id]
  );

  const courses = await q<{ id: string; title: string; slug: string; completed: number; total: number; next_lesson: string | null; next_title: string | null }>(
    `SELECT c.id, c.title, c.slug,
       (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = ? AND lp.course_id = c.id AND lp.completed_at IS NOT NULL) AS completed,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS total,
       (SELECT l.id FROM lessons l LEFT JOIN lesson_progress lp2 ON lp2.lesson_id = l.id AND lp2.user_id = ?
          WHERE l.course_id = c.id AND lp2.completed_at IS NULL ORDER BY l.position LIMIT 1) AS next_lesson,
       (SELECT l.title FROM lessons l LEFT JOIN lesson_progress lp3 ON lp3.lesson_id = l.id AND lp3.user_id = ?
          WHERE l.course_id = c.id AND lp3.completed_at IS NULL ORDER BY l.position LIMIT 1) AS next_title
     FROM enrollments e JOIN courses c ON c.id = e.course_id
     WHERE e.user_id = ? AND e.status <> 'dropped'
     ORDER BY e.last_activity_at DESC LIMIT 4`,
    [user.id, user.id, user.id, user.id]
  );

  const assignments = await q<{ id: string; title: string; due_at: string | null; course_id: string; course_title: string; max_points: number; status: string | null; grade: number | null }>(
    `SELECT a.id, a.title, a.due_at, a.course_id, c.title AS course_title, a.max_points, s.status, s.grade
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = ?
     LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = ?
     WHERE s.id IS NULL OR s.status = 'submitted'
     ORDER BY a.due_at IS NULL, a.due_at ASC LIMIT 4`,
    [user.id, user.id]
  );

  const notifications = await q<{ id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }>(
    "SELECT id, title, body, link, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 6",
    [user.id]
  );
  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-6">
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{t(lang, "You do not have access to that page.", "مش مسموح لك تدخل الصفحة دي.")}</p> : null}
      <PageHeader
        title={t(lang, `Welcome back, ${user.name.split(" ")[0]}`, `أهلاً بيك تاني، ${user.name.split(" ")[0]}`)}
        subtitle={t(lang, "Your learning at a glance, built from real activity.", "تعلّمك في نظرة واحدة، من نشاطك الحقيقي.")}
        action={<Link href="/courses" className="btn-primary btn-sm">{t(lang, "Browse courses", "اتفرج على الكورسات")}</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t(lang, "Enrolled courses", "كورسات مسجّلة")} value={enrolled} icon={<BookOpen className="h-4 w-4" />} />
        <Stat label={t(lang, "Lessons completed", "دروس خلصتها")} value={completedLessons} icon={<CheckCircle2 className="h-4 w-4" />} />
        <Stat label={t(lang, "Average quiz score", "متوسط درجات الكويزات")} value={avg[0]?.avg ? `${Math.round(Number(avg[0].avg))}%` : "—"} icon={<TrendingUp className="h-4 w-4" />} hint={avg[0]?.avg ? t(lang, "Across submitted attempts", "على كل المحاولات المسلّمة") : t(lang, "Take a quiz to see this", "حل كويز عشان تشوفها")} />
        <Stat label={t(lang, "Certificates", "الشهادات")} value={certificates} icon={<Award className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h2 className="text-base font-bold">{t(lang, "Continue learning", "كمّل تعلّمك")}</h2>
              <Link href="/dashboard/courses" className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "All my courses", "كل كورساتي")}</Link>
            </div>
            <div className="divide-y divide-slate-100">
              {courses.map((course) => {
                const percent = pct(course.completed, course.total);
                return (
                  <div key={course.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{course.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {course.completed} {t(lang, "of", "من")} {course.total} {t(lang, "lessons complete", "درس مكتمل")}
                        {course.next_title ? ` · ${t(lang, "next", "التالي")}: ${course.next_title}` : ""}
                      </p>
                      <ProgressBar value={percent} className="mt-2 max-w-xs" tone={percent === 100 ? "green" : "brand"} />
                    </div>
                    <Link href={`/learn/${course.id}${course.next_lesson ? `?lesson=${course.next_lesson}` : ""}`} className="btn-ghost btn-sm shrink-0">
                      {percent === 100 ? t(lang, "Review", "مراجعة") : t(lang, "Continue", "كمّل")}
                    </Link>
                  </div>
                );
              })}
              {!courses.length ? (
                <div className="p-5">
                  <EmptyState title={t(lang, "You are not enrolled in a course yet", "لسه مسجلتش في أي كورس")} body={t(lang, "Pick a course from the catalogue and start learning.", "اختار كورس من الكتالوج وابدأ.")} action={<Link href="/courses" className="btn-primary btn-sm">{t(lang, "Browse courses", "اتفرج على الكورسات")}</Link>} />
                </div>
              ) : null}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h2 className="text-base font-bold">{t(lang, "Assignments to do", "واجبات مطلوبة")}</h2>
              <Link href="/dashboard/assignments" className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "All assignments", "كل الواجبات")}</Link>
            </div>
            <div className="divide-y divide-slate-100">
              {assignments.map((assignment) => (
                <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <p className="text-sm font-semibold text-ink">{assignment.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{assignment.course_title} · {assignment.max_points} {t(lang, "points", "درجة")} · {t(lang, "due", "آخر ميعاد")} {formatDate(assignment.due_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {assignment.status === "submitted" ? <Badge tone="amber">{t(lang, "Submitted", "اتسلّم")}</Badge> : <Badge tone="slate">{t(lang, "Not started", "لسه ما بدأتش")}</Badge>}
                    <Link href={`/learn/${assignment.course_id}/assignment/${assignment.id}`} className="btn-ghost btn-sm">{t(lang, "Open", "افتح")}</Link>
                  </div>
                </div>
              ))}
              {!assignments.length ? <p className="p-5 text-sm text-slate-500">{t(lang, "No assignments waiting. You are up to date.", "مفيش واجبات مستنية. إنت متظبط.")}</p> : null}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h2 className="flex items-center gap-2 text-base font-bold"><Bell className="h-4 w-4" /> {t(lang, "Notifications", "الإشعارات")} {unread ? <Badge tone="brand">{unread} {t(lang, "new", "جديد")}</Badge> : null}</h2>
              {unread ? (
                <form action={markNotificationsReadAction}>
                  <button className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Mark all read", "علّم الكل كمقروء")}</button>
                </form>
              ) : null}
            </div>
            <ul className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <li key={n.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm ${n.read_at ? "font-medium text-slate-700" : "font-semibold text-ink"}`}>{n.title}</p>
                    {!n.read_at ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" /> : null}
                  </div>
                  {n.body ? <p className="mt-0.5 text-xs leading-5 text-slate-500">{n.body}</p> : null}
                  <p className="mt-1 text-[11px] text-slate-400">{relativeTime(n.created_at)}</p>
                </li>
              ))}
              {!notifications.length ? <li className="p-4 text-sm text-slate-500">{t(lang, "Nothing yet.", "لسه مفيش.")}</li> : null}
            </ul>
          </Card>

          <AiPanel />

          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> {t(lang, "How certificates work", "الشهادات بتشتغل إزاي")}</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">{t(lang, "Finish every lesson and pass every quiz in a course. The certificate is issued automatically with a unique code that anyone can verify.", "خلّص كل درس ونجح في كل كويز في الكورس. الشهادة بتطلع لوحدها بكود فريد أي حد يقدر يتحقق منه.")}</p>
            <Link href="/dashboard/certificates" className="mt-3 inline-block text-xs font-semibold text-brand-600 hover:underline">{t(lang, "View my certificates", "شوف شهاداتي")}</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
