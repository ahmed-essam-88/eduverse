import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, CheckCircle2, Circle, Clock, Download, FileText, PlayCircle } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canManageCourse, getCourseById, isEnrolled } from "@/lib/course";
import { ProgressBar } from "@/components/ui";
import { AiPanel } from "@/components/AiPanel";
import { bookmarkLessonAction, completeLessonAction } from "@/app/actions";

export const dynamic = "force-dynamic";

function LessonBody({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="prose-lesson">
      {blocks.map((block, i) =>
        block.startsWith("## ") ? <h2 key={i}>{block.replace(/^##\s*/, "")}</h2> : <p key={i}>{block}</p>
      )}
    </div>
  );
}

function videoEmbed(url: string): { kind: "iframe" | "video"; src: string } {
  const youtube = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  if (youtube) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${youtube[1]}` };
  if (url.endsWith(".mp4") || url.endsWith(".webm") || url.startsWith("/api/files/")) return { kind: "video", src: url };
  return { kind: "iframe", src: url };
}

export default async function LearnPage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ lesson?: string; error?: string }> }) {
  const lang = await getLang();
  const { courseId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const course = await getCourseById(courseId);
  if (!course) notFound();
  const enrolled = await isEnrolled(user.id, courseId);
  const canManage = canManageCourse(user, course);
  if (!enrolled && !canManage) redirect(`/courses/${course.slug}`);

  const sections = await q<{ id: string; title: string }>("SELECT id, title FROM sections WHERE course_id = ? ORDER BY position", [courseId]);
  const lessons = await q<{ id: string; section_id: string; title: string; content: string | null; video_url: string | null; attachment_url: string | null; attachment_name: string | null; duration_minutes: number; position: number }>(
    "SELECT id, section_id, title, content, video_url, attachment_url, attachment_name, duration_minutes, position FROM lessons WHERE course_id = ? ORDER BY position",
    [courseId]
  );
  if (!lessons.length) {
    return <div className="card p-8 text-center text-sm text-slate-500">{t(lang, "This course has no lessons yet.", "الكورس ده مفيش فيه دروس لسه.")}</div>;
  }
  const progressRows = await q<{ lesson_id: string; completed_at: string | null; bookmarked: number }>(
    "SELECT lesson_id, completed_at, bookmarked FROM lesson_progress WHERE user_id = ? AND course_id = ?", [user.id, courseId]
  );
  const progressMap = new Map(progressRows.map((r) => [r.lesson_id, r]));
  const current = lessons.find((l) => l.id === sp.lesson) ?? lessons[0];
  const currentIndex = lessons.findIndex((l) => l.id === current.id);
  const next = lessons[currentIndex + 1] ?? null;
  const prev = lessons[currentIndex - 1] ?? null;
  const completedCount = progressRows.filter((r) => r.completed_at).length;
  const isComplete = Boolean(progressMap.get(current.id)?.completed_at);
  const isBookmarked = Boolean(progressMap.get(current.id)?.bookmarked);

  const quizzes = await q<{ id: string; title: string; pass_score: number; time_limit_minutes: number }>(
    "SELECT id, title, pass_score, time_limit_minutes FROM quizzes WHERE course_id = ? AND status = 'published'", [courseId]
  );
  const assignments = await q<{ id: string; title: string; due_at: string | null }>("SELECT id, title, due_at FROM assignments WHERE course_id = ?", [courseId]);
  const embed = current.video_url ? videoEmbed(current.video_url) : null;

  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1300px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t(lang, "Dashboard", "لوحة التحكم")}</Link>
          <div className="min-w-0 flex-1 px-4 text-center">
            <p className="truncate text-sm font-bold text-ink">{course.title}</p>
            <div className="mx-auto mt-1 hidden max-w-sm items-center gap-2 sm:flex">
              <ProgressBar value={Math.round((completedCount / lessons.length) * 100)} />
              <span className="shrink-0 text-[11px] text-slate-500">{completedCount}/{lessons.length}</span>
            </div>
          </div>
          {canManage ? <Link href={`/instructor/courses/${courseId}`} className="btn-ghost btn-sm">{t(lang, "Manage", "إدارة")}</Link> : <span className="w-20" />}
        </div>
      </header>

      <div className="mx-auto flex max-w-[1300px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="lg:w-80 lg:shrink-0">
          <div className="card overflow-hidden lg:sticky lg:top-24">
            <div className="border-b border-slate-100 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Curriculum", "المحتوى")}</p>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {sections.map((section, si) => {
                const items = lessons.filter((l) => l.section_id === section.id);
                return (
                  <div key={section.id} className="border-b border-slate-100 last:border-0">
                    <p className="px-4 pt-3 text-xs font-bold text-slate-700">{si + 1}. {section.title}</p>
                    <ul className="p-2">
                      {items.map((lesson) => {
                        const done = Boolean(progressMap.get(lesson.id)?.completed_at);
                        const active = lesson.id === current.id;
                        return (
                          <li key={lesson.id}>
                            <Link href={`/learn/${courseId}?lesson=${lesson.id}`} className={`flex items-start gap-2 rounded-lg px-2 py-2 text-sm ${active ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-600 hover:bg-slate-50"}`}>
                              {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
                              <span className="flex-1">{lesson.title}</span>
                              <span className="shrink-0 text-[11px] text-slate-400">{lesson.duration_minutes}m</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
            {quizzes.length || assignments.length ? (
              <div className="border-t border-slate-100 p-3">
                <p className="px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Assessment", "التقييم")}</p>
                {quizzes.map((quiz) => (
                  <Link key={quiz.id} href={`/learn/${courseId}/quiz/${quiz.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-600 hover:bg-slate-50">
                    <FileText className="h-4 w-4 text-brand-500" /> {quiz.title}
                  </Link>
                ))}
                {assignments.map((a) => (
                  <Link key={a.id} href={`/learn/${courseId}/assignment/${a.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-600 hover:bg-slate-50">
                    <BookOpen className="h-4 w-4 text-amber-500" /> {a.title}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {sp.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{sp.error}</p> : null}
          <div className="card overflow-hidden">
            {embed ? (
              <div className="aspect-video w-full bg-black">
                {embed.kind === "iframe" ? (
                  <iframe src={embed.src} title={current.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen />
                ) : (
                  <video src={embed.src} controls className="h-full w-full" />
                )}
              </div>
            ) : (
              <div className="flex aspect-[21/7] items-center justify-center bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-500 text-white">
                <PlayCircle className="h-12 w-12 opacity-80" />
              </div>
            )}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Lesson {currentIndex + 1} of {lessons.length}</p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight">{current.title}</h1>
                </div>
                <span className="flex items-center gap-1.5 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" /> {current.duration_minutes} min</span>
              </div>

              {current.content ? <div className="mt-6"><LessonBody content={current.content} /></div> : <p className="mt-6 text-sm text-slate-500">{t(lang, "This lesson has no written content.", "الدرس ده مفيش فيه محتوى مكتوب.")}</p>}

              {current.attachment_url ? (
                <a href={current.attachment_url} className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" download>
                  <Download className="h-4 w-4" /> {current.attachment_name || "Download material"}
                </a>
              ) : null}

              <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5">
                <form action={completeLessonAction}>
                  <input type="hidden" name="lessonId" value={current.id} />
                  <input type="hidden" name="courseId" value={courseId} />
                  <input type="hidden" name="done" value={isComplete ? "0" : "1"} />
                  <button className={isComplete ? "btn-ghost btn-sm" : "btn-primary btn-sm"}>
                    <CheckCircle2 className="h-4 w-4" /> {isComplete ? "Completed — undo" : "Mark as complete"}
                  </button>
                </form>
                <form action={bookmarkLessonAction}>
                  <input type="hidden" name="lessonId" value={current.id} />
                  <input type="hidden" name="courseId" value={courseId} />
                  <button className="btn-ghost btn-sm"><Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-brand-500 text-brand-500" : ""}`} /> {isBookmarked ? "Bookmarked" : "Bookmark"}</button>
                </form>
                <div className="ml-auto flex gap-2">
                  {prev ? <Link href={`/learn/${courseId}?lesson=${prev.id}`} className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> {t(lang, "Previous", "السابق")}</Link> : null}
                  {next ? <Link href={`/learn/${courseId}?lesson=${next.id}`} className="btn-dark btn-sm">{t(lang, "Next lesson", "الدرس التالي")} <ArrowRight className="h-4 w-4" /></Link> : null}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <AiPanel courseId={courseId} lessonId={current.id} />
          </div>
        </main>
      </div>
    </div>
  );
}
