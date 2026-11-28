import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Card } from "@/components/ui";
import { createCourseAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "New course" };

export default async function NewCoursePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const categories = await q<{ id: string; name: string }>("SELECT id, name FROM categories ORDER BY name");
  return (
    <div className="max-w-3xl">
      <PageHeader title="Create a course" subtitle="You can add lessons and assessments after saving the basics." />
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <Card className="p-6">
        <form action={createCourseAction} className="space-y-4">
          <div>
            <label className="label" htmlFor="title">Course title</label>
            <input id="title" name="title" required minLength={4} className="input" placeholder="e.g. Introduction to Statistics" />
          </div>
          <div>
            <label className="label" htmlFor="subtitle">Short subtitle</label>
            <input id="subtitle" name="subtitle" className="input" placeholder="One line that explains the value" />
          </div>
          <div>
            <label className="label" htmlFor="description">Description</label>
            <textarea id="description" name="description" className="input min-h-[120px]" placeholder="What the course covers and who it is for" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="categoryId">Category</label>
              <select id="categoryId" name="categoryId" className="input">
                <option value="">Uncategorised</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="level">Level</label>
              <select id="level" name="level" className="input">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="priceCents">Price (cents, 0 = free)</label>
              <input id="priceCents" name="priceCents" type="number" min={0} defaultValue={0} className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="outcomes">What students will learn (one per line)</label>
            <textarea id="outcomes" name="outcomes" className="input min-h-[90px]" placeholder="Explain core concepts" />
          </div>
          <div>
            <label className="label" htmlFor="requirements">Requirements</label>
            <input id="requirements" name="requirements" className="input" placeholder="What students should know first" />
          </div>
          <input type="hidden" name="language" value="en" />
          <button className="btn-primary">Create course</button>
          <p className="text-xs text-slate-500">Instructor: {user.name}. The course is saved as a draft until you publish it.</p>
        </form>
      </Card>
    </div>
  );
}
