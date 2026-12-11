import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { GraduationCap, Search } from "lucide-react";
import { q } from "@/lib/db";
import { CourseCard, EmptyState } from "@/components/ui";
import { getCurrentUser, homeFor } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; level?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const user = await getCurrentUser();
  const search = (params.q || "").trim();
  const category = params.category || "";
  const level = params.level || "";

  const filters: string[] = ["c.status = 'published'"];
  const args: unknown[] = [];
  if (search) {
    filters.push("(LOWER(c.title) LIKE ? OR LOWER(c.subtitle) LIKE ? OR LOWER(c.description) LIKE ?)");
    const like = `%${search.toLowerCase()}%`;
    args.push(like, like, like);
  }
  if (category) {
    filters.push("cat.slug = ?");
    args.push(category);
  }
  if (level) {
    filters.push("c.level = ?");
    args.push(level);
  }

  const courses = await q<{ id: string; slug: string; title: string; subtitle: string | null; level: string; lesson_count: number; instructor_name: string | null; category_name: string | null; cover_url: string | null; duration_minutes: number }>(
    `SELECT c.id, c.slug, c.title, c.subtitle, c.level, c.cover_url, c.duration_minutes,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
       u.name AS instructor_name, cat.name AS category_name
     FROM courses c
     LEFT JOIN users u ON u.id = c.instructor_id
     LEFT JOIN categories cat ON cat.id = c.category_id
     WHERE ${filters.join(" AND ")}
     ORDER BY c.published_at DESC`,
    args
  );
  const categories = await q<{ slug: string; name: string }>("SELECT slug, name FROM categories ORDER BY name");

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
        <h1 className="text-3xl font-bold tracking-tight">{t(lang, "Course catalogue", "دليل الكورسات")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t(lang, `${courses.length} published course${courses.length === 1 ? "" : "s"}. Every course is free to enrol on this deployment.`, `${courses.length} كورس منشور. كل الكورسات مجانية التسجيل على النسخة دي.`)}</p>

        <form className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={search} placeholder={t(lang, "Search courses, topics, instructors", "ابحث في الكورسات والمواضيع والمدرّبين")} className="input pl-9" />
          </div>
          <select name="category" defaultValue={category} className="input sm:w-48">
            <option value="">{t(lang, "All categories", "كل الأقسام")}</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <select name="level" defaultValue={level} className="input sm:w-40">
            <option value="">{t(lang, "Any level", "أي مستوى")}</option>
            <option value="beginner">{t(lang, "Beginner", "مبتدئ")}</option>
            <option value="intermediate">{t(lang, "Intermediate", "متوسط")}</option>
            <option value="advanced">{t(lang, "Advanced", "متقدم")}</option>
          </select>
          <button className="btn-primary">{t(lang, "Search", "بحث")}</button>
        </form>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} href={`/courses/${course.slug}`} course={course} lang={lang} />
          ))}
        </div>
        {!courses.length ? (
          <div className="mt-8">
            <EmptyState title={t(lang, "No courses match that search", "مفيش كورسات مطابقة للبحث")} body={t(lang, "Try a different keyword or clear the filters.", "جرّب كلمة تانية أو امسح الفلاتر.")} action={<Link href="/courses" className="btn-ghost btn-sm">{t(lang, "Clear filters", "امسح الفلاتر")}</Link>} />
          </div>
        ) : null}
      </main>
    </div>
  );
}
