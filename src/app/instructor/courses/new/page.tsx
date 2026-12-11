import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Card } from "@/components/ui";
import { createCourseAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "New course" };

export default async function NewCoursePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const user = await requireUser();
  const categories = await q<{ id: string; name: string }>("SELECT id, name FROM categories ORDER BY name");
  return (
    <div className="max-w-3xl">
      <PageHeader title={t(lang, "Create a course", "إنشاء كورس")} subtitle={t(lang, "You can add lessons and assessments after saving the basics.", "تقدر تضيف الدروس والتقييمات بعد ما تحفظ الأساسيات.")} />
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <Card className="p-6">
        <form action={createCourseAction} className="space-y-4">
          <div>
            <label className="label" htmlFor="title">{t(lang, "Course title", "عنوان الكورس")}</label>
            <input id="title" name="title" required minLength={4} className="input" placeholder={t(lang, "e.g. Introduction to Statistics", "مثال: مقدمة في الإحصاء")} />
          </div>
          <div>
            <label className="label" htmlFor="subtitle">{t(lang, "Short subtitle", "عنوان فرعي قصير")}</label>
            <input id="subtitle" name="subtitle" className="input" placeholder={t(lang, "One line that explains the value", "سطر واحد يوضح القيمة")} />
          </div>
          <div>
            <label className="label" htmlFor="description">{t(lang, "Description", "الوصف")}</label>
            <textarea id="description" name="description" className="input min-h-[120px]" placeholder={t(lang, "What the course covers and who it is for", "الكورس بيغطي إيه ولمين")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="categoryId">{t(lang, "Category", "القسم")}</label>
              <select id="categoryId" name="categoryId" className="input">
                <option value="">{t(lang, "Uncategorised", "بدون قسم")}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="level">{t(lang, "Level", "المستوى")}</label>
              <select id="level" name="level" className="input">
                <option value="beginner">{t(lang, "Beginner", "مبتدئ")}</option>
                <option value="intermediate">{t(lang, "Intermediate", "متوسط")}</option>
                <option value="advanced">{t(lang, "Advanced", "متقدم")}</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="priceCents">{t(lang, "Price (cents, 0 = free)", "السعر (قروش، 0 = مجاني)")}</label>
              <input id="priceCents" name="priceCents" type="number" min={0} defaultValue={0} className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="outcomes">{t(lang, "What students will learn (one per line)", "اللي الطالب هيتعلمه (سطر لكل نقطة)")}</label>
            <textarea id="outcomes" name="outcomes" className="input min-h-[90px]" placeholder={t(lang, "Explain core concepts", "اشرح المفاهيم الأساسية")} />
          </div>
          <div>
            <label className="label" htmlFor="requirements">{t(lang, "Requirements", "المتطلبات")}</label>
            <input id="requirements" name="requirements" className="input" placeholder={t(lang, "What students should know first", "اللي لازم الطالب يعرفه الأول")} />
          </div>
          <input type="hidden" name="language" value="en" />
          <button className="btn-primary">{t(lang, "Create course", "إنشاء الكورس")}</button>
          <p className="text-xs text-slate-500">Instructor: {user.name}. The course is saved as a draft until you publish it.</p>
        </form>
      </Card>
    </div>
  );
}
