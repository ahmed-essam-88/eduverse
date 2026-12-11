import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CheckCircle2, Clock, GraduationCap, PlayCircle, Users } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { getCourseBySlug, isEnrolled, courseProgress } from "@/lib/course";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { Badge, ProgressBar } from "@/components/ui";
import { enrollAction } from "@/app/actions";
import { humanDuration, parseJson } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const lang = await getLang();
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const user = await getCurrentUser();
  const enrolled = user ? await isEnrolled(user.id, course.id) : false;
  const progress = user && enrolled ? await courseProgress(user.id, course.id) : null;
  const sections = await q<{ id: string; title: string; position: number }>("SELECT id, title, position FROM sections WHERE course_id = ? ORDER BY position", [course.id]);
  const lessons = await q<{ id: string; section_id: string; title: string; duration_minutes: number; is_preview: number }>(
    "SELECT id, section_id, title, duration_minutes, is_preview FROM lessons WHERE course_id = ? ORDER BY position", [course.id]
  );
  const quizCount = await q1<{ n: number }>("SELECT COUNT(*) AS n FROM quizzes WHERE course_id = ? AND status = 'published'", [course.id]);
  const outcomes = parseJson<string[]>(course.outcomes, []);
  const canManage = user && (user.role === "super_admin" || (user.role === "instructor" && course.instructor_id === user.id));

  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-lg font-black tracking-tight">EDUVERSE</span>
          </Link>
          <div className="flex items-center gap-2">
            {user ? <Link href={homeFor(user.role)} className="btn-ghost btn-sm">{t(lang, "Dashboard", "لوحة التحكم")}</Link> : <><Link href="/login" className="btn-ghost btn-sm">{t(lang, "Log in", "تسجيل الدخول")}</Link><Link href="/register" className="btn-primary btn-sm">{t(lang, "Sign up", "حساب جديد")}</Link></>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {course.category_name ? <Badge tone="brand">{course.category_name}</Badge> : null}
              <Badge tone="slate" className="capitalize">{lang === "ar" ? ({ beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم" } as Record<string, string>)[String(course.level).toLowerCase()] || course.level : course.level}</Badge>
              {course.status !== "published" ? <Badge tone="amber">{t(lang, "Draft — only staff can see this", "مسودة — بيشوفها الفريق بس")}</Badge> : null}
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{course.title}</h1>
            <p className="mt-2 text-base text-slate-600">{course.subtitle}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-500">
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {course.student_count ?? 0} {t(lang, "enrolled", "مسجل")}</span>
              <span className="flex items-center gap-1.5"><BookOpen className="h-4 w-4" /> {course.lesson_count ?? 0} {t(lang, "lessons", "درس")}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {lang === "ar" ? `${course.duration_minutes} دقيقة` : humanDuration(course.duration_minutes)}</span>
              <span>{t(lang, "By", "مع")} {course.instructor_name}</span>
            </div>

            <div className="mt-8 card p-6">
              <h2 className="text-lg font-bold">{t(lang, "About this course", "عن الكورس")}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">{course.description}</p>
              {outcomes.length ? (
                <>
                  <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">{t(lang, "What you will learn", "اللي هتتعلمه")}</h3>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {outcomes.map((item) => (
                      <li key={item} className="flex gap-2 text-sm text-slate-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {course.requirements ? (
                <>
                  <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">{t(lang, "Requirements", "المتطلبات")}</h3>
                  <p className="mt-2 text-sm text-slate-600">{course.requirements}</p>
                </>
              ) : null}
            </div>

            <div className="mt-6 card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">{t(lang, "Curriculum", "المحتوى")}</h2>
                <span className="text-xs text-slate-500">{t(lang, `${sections.length} sections · ${lessons.length} lessons · ${quizCount?.n ?? 0} quizzes`, `${sections.length} قسم · ${lessons.length} درس · ${quizCount?.n ?? 0} اختبار`)}</span>
              </div>
              <div className="mt-4 space-y-3">
                {sections.map((section, index) => {
                  const sectionLessons = lessons.filter((l) => l.section_id === section.id);
                  return (
                    <details key={section.id} open={index === 0} className="rounded-xl border border-slate-200">
                      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink">
                        <span className="mr-2 text-slate-400">{String(index + 1).padStart(2, "0")}</span>{section.title}
                        <span className="ml-2 text-xs font-normal text-slate-400">{sectionLessons.length} {t(lang, "lessons", "درس")}</span>
                      </summary>
                      <ul className="border-t border-slate-100">
                        {sectionLessons.map((lesson) => (
                          <li key={lesson.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                            <span className="flex items-center gap-2 text-slate-700">
                              {lesson.is_preview ? <PlayCircle className="h-4 w-4 text-brand-500" /> : <BookOpen className="h-4 w-4 text-slate-300" />}
                              {lesson.title}
                              {lesson.is_preview ? <Badge tone="green">{t(lang, "Preview", "معاينة")}</Badge> : null}
                            </span>
                            <span className="shrink-0 text-xs text-slate-400">{lesson.duration_minutes} min</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="h-40 bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-500">
                {course.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={course.cover_url} alt="" className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="p-5">
                <p className="text-2xl font-bold">{course.price_cents ? `$${(course.price_cents / 100).toFixed(2)}` : "Free"}</p>
                {progress ? (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-slate-500"><span>{t(lang, "Your progress", "تقدمك")}</span><span>{progress.completed}/{progress.total}</span></div>
                    <ProgressBar value={progress.percent} className="mt-2" />
                    <Link href={`/learn/${course.id}${progress.nextLesson ? `?lesson=${progress.nextLesson.id}` : ""}`} className="btn-primary mt-4 w-full">{t(lang, "Continue learning", "كمّل التعلم")}</Link>
                  </div>
                ) : enrolled ? (
                  <Link href={`/learn/${course.id}`} className="btn-primary mt-4 w-full">{t(lang, "Open course", "افتح الكورس")}</Link>
                ) : user ? (
                  <form action={enrollAction} className="mt-4">
                    <input type="hidden" name="courseId" value={course.id} />
                    <button className="btn-primary w-full">{t(lang, "Enrol now", "سجّل دلوقتي")}</button>
                  </form>
                ) : (
                  <Link href={`/login?next=/courses/${course.slug}`} className="btn-primary mt-4 w-full">{t(lang, "Log in to enrol", "سجّل دخول عشان تسجّل في الكورس")}</Link>
                )}
                {canManage ? <Link href={`/instructor/courses/${course.id}`} className="btn-ghost mt-2 w-full">{t(lang, "Manage course", "إدارة الكورس")}</Link> : null}
                <ul className="mt-5 space-y-2 text-xs text-slate-500">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {t(lang, "Lifetime access to lessons", "وصول دائم للدروس")}</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {t(lang, "Timed quizzes with instant results", "اختبارات بوقت ونتيجة فورية")}</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {t(lang, "Certificate with public verification", "شهادة بتحقق عام")}</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {t(lang, "AI study assistant", "مساعد المذاكرة")}</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
