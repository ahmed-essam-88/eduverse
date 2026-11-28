import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookOpen, Eye, FileText, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canManageCourse, getCourseById } from "@/lib/course";
import { Badge, Card, PageHeader, ProgressBar, ScorePill } from "@/components/ui";
import { UploadField } from "@/components/UploadField";
import {
  createAnnouncementAction, createAssignmentAction, createLessonAction, createQuestionAction, createQuizAction,
  createSectionAction, deleteLessonAction, deleteQuestionAction, publishCourseAction, reviewAiGenerationAction,
  unpublishCourseAction, updateCourseAction, updateLessonAction
} from "@/app/actions";
import { formatDate, formatDateTime, pct, parseJson, truncate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ManageCoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const course = await getCourseById(id);
  if (!course) notFound();
  if (!canManageCourse(user, course)) redirect("/dashboard?error=forbidden");

  const categories = await q<{ id: string; name: string }>("SELECT id, name FROM categories ORDER BY name");
  const sections = await q<{ id: string; title: string }>("SELECT id, title FROM sections WHERE course_id = ? ORDER BY position", [id]);
  const lessons = await q<{ id: string; section_id: string; title: string; content: string | null; video_url: string | null; attachment_url: string | null; attachment_name: string | null; duration_minutes: number; is_preview: number }>(
    "SELECT id, section_id, title, content, video_url, attachment_url, attachment_name, duration_minutes, is_preview FROM lessons WHERE course_id = ? ORDER BY position", [id]
  );
  const quizzes = await q<{ id: string; title: string; time_limit_minutes: number; pass_score: number; max_attempts: number; shuffle: number; status: string }>(
    "SELECT id, title, time_limit_minutes, pass_score, max_attempts, shuffle, status FROM quizzes WHERE course_id = ? ORDER BY created_at", [id]
  );
  const questions = await q<{ id: string; quiz_id: string; type: string; prompt: string; options: string; correct_answer: string | null; points: number; explanation: string | null }>(
    "SELECT id, quiz_id, type, prompt, options, correct_answer, points, explanation FROM questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?) ORDER BY position", [id]
  );
  const assignments = await q<{ id: string; title: string; due_at: string | null; max_points: number }>("SELECT id, title, due_at, max_points FROM assignments WHERE course_id = ?", [id]);
  const announcements = await q<{ id: string; title: string; body: string; created_at: string }>("SELECT id, title, body, created_at FROM announcements WHERE course_id = ? ORDER BY created_at DESC", [id]);
  const students = await q<{ id: string; name: string; email: string; enrolled_at: string; status: string; completed: number; avg_score: number | null }>(
    `SELECT e.id, u.name, u.email, e.enrolled_at, e.status,
       (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id AND lp.completed_at IS NOT NULL) AS completed,
       (SELECT AVG(CAST(a.score AS REAL) / a.max_score * 100) FROM quiz_attempts a JOIN quizzes qz ON qz.id = a.quiz_id WHERE a.user_id = e.user_id AND qz.course_id = e.course_id AND a.max_score > 0) AS avg_score
     FROM enrollments e JOIN users u ON u.id = e.user_id WHERE e.course_id = ? ORDER BY e.enrolled_at DESC`, [id]
  );
  const aiDrafts = await q<{ id: string; kind: string; prompt: string; output: string; model: string | null; status: string; created_at: string; author: string }>(
    `SELECT g.id, g.kind, g.prompt, g.output, g.model, g.status, g.created_at, u.name AS author
     FROM ai_generations g JOIN users u ON u.id = g.user_id WHERE g.course_id = ? ORDER BY g.created_at DESC LIMIT 10`, [id]
  );
  const totalLessons = lessons.length;
  const outcomes = parseJson<string[]>(course.outcomes, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title={course.title}
        subtitle={`${course.status === "published" ? "Published" : "Draft"} · ${students.length} students · ${totalLessons} lessons`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/courses/${course.slug}`} className="btn-ghost btn-sm"><Eye className="h-4 w-4" /> Public page</Link>
            {course.status === "published" ? (
              <form action={unpublishCourseAction}><input type="hidden" name="courseId" value={id} /><button className="btn-ghost btn-sm">Unpublish</button></form>
            ) : (
              <form action={publishCourseAction}><input type="hidden" name="courseId" value={id} /><button className="btn-primary btn-sm">Publish course</button></form>
            )}
          </div>
        }
      />
      {sp.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Saved.</p> : null}
      {sp.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{sp.error}</p> : null}

      <nav className="flex flex-wrap gap-2 text-xs font-semibold">
        {[["basics", "Basics"], ["curriculum", "Curriculum"], ["quizzes", "Quizzes"], ["assignments", "Assignments"], ["announcements", "Announcements"], ["students", "Students"], ["ai", "AI drafts"]].map(([anchor, label]) => (
          <a key={anchor} href={`#${anchor}`} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-600 hover:border-brand-300 hover:text-brand-700">{label}</a>
        ))}
      </nav>

      <Card id="basics" className="scroll-mt-24 p-6">
        <h2 className="text-base font-bold">Course basics</h2>
        <form action={updateCourseAction} className="mt-4 space-y-4">
          <input type="hidden" name="courseId" value={id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Title</label>
              <input name="title" defaultValue={course.title} required className="input" />
            </div>
            <div>
              <label className="label">Subtitle</label>
              <input name="subtitle" defaultValue={course.subtitle ?? ""} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea name="description" defaultValue={course.description ?? ""} className="input min-h-[120px]" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Category</label>
              <select name="categoryId" defaultValue={course.category_id ?? ""} className="input">
                <option value="">Uncategorised</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Level</label>
              <select name="level" defaultValue={course.level} className="input">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label">Price (cents)</label>
              <input name="priceCents" type="number" min={0} defaultValue={course.price_cents} className="input" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Cover image URL</label>
              <input name="coverUrl" defaultValue={course.cover_url ?? ""} className="input" placeholder="https://…" />
            </div>
            <div>
              <label className="label">Promo video URL</label>
              <input name="promoVideoUrl" defaultValue={course.promo_video_url ?? ""} className="input" placeholder="https://…" />
            </div>
          </div>
          <div>
            <label className="label">Outcomes (one per line)</label>
            <textarea name="outcomes" defaultValue={outcomes.join("\n")} className="input min-h-[90px]" />
          </div>
          <div>
            <label className="label">Requirements</label>
            <textarea name="requirements" defaultValue={course.requirements ?? ""} className="input min-h-[60px]" />
          </div>
          <button className="btn-primary">Save changes</button>
        </form>
      </Card>

      <Card id="curriculum" className="scroll-mt-24 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">Curriculum</h2>
          <span className="text-xs text-slate-500">{sections.length} sections · {lessons.length} lessons</span>
        </div>
        <div className="mt-4 space-y-4">
          {sections.map((section, index) => {
            const items = lessons.filter((l) => l.section_id === section.id);
            return (
              <div key={section.id} className="rounded-xl border border-slate-200">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5">
                  <p className="text-sm font-semibold">{index + 1}. {section.title}</p>
                  <span className="text-xs text-slate-500">{items.length} lessons</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {items.map((lesson) => (
                    <li key={lesson.id} className="px-4 py-3">
                      <details>
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 font-medium text-ink"><BookOpen className="h-4 w-4 text-slate-400" /> {lesson.title} {lesson.is_preview ? <Badge tone="green">Preview</Badge> : null}</span>
                          <span className="text-xs text-slate-400">{lesson.duration_minutes} min</span>
                        </summary>
                        <form action={updateLessonAction} className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
                          <input type="hidden" name="courseId" value={id} />
                          <input type="hidden" name="lessonId" value={lesson.id} />
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="sm:col-span-2"><label className="label">Title</label><input name="title" defaultValue={lesson.title} className="input" /></div>
                            <div><label className="label">Duration (min)</label><input name="durationMinutes" type="number" min={1} defaultValue={lesson.duration_minutes} className="input" /></div>
                          </div>
                          <div><label className="label">Content</label><textarea name="content" defaultValue={lesson.content ?? ""} className="input min-h-[140px]" /></div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div><label className="label">Video URL</label><input name="videoUrl" defaultValue={lesson.video_url ?? ""} className="input" /></div>
                            <div><label className="label">Attachment name</label><input name="attachmentName" defaultValue={lesson.attachment_name ?? ""} className="input" /></div>
                          </div>
                          <UploadField name="attachmentUrl" label="Upload attachment" defaultValue={lesson.attachment_url ?? ""} />
                          <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="isPreview" defaultChecked={Boolean(lesson.is_preview)} /> Free preview</label>
                          <div className="flex gap-2">
                            <button className="btn-primary btn-sm">Save lesson</button>
                            <button formAction={deleteLessonAction} className="btn-danger btn-sm"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                          </div>
                        </form>
                      </details>
                    </li>
                  ))}
                  {!items.length ? <li className="px-4 py-3 text-xs text-slate-500">No lessons in this section yet.</li> : null}
                </ul>
              </div>
            );
          })}
          {!sections.length ? <p className="text-sm text-slate-500">Start by creating a section.</p> : null}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <form action={createSectionAction} className="rounded-xl border border-slate-200 p-4">
            <input type="hidden" name="courseId" value={id} />
            <label className="label">New section</label>
            <div className="flex gap-2"><input name="title" required className="input" placeholder="Section title" /><button className="btn-ghost btn-sm shrink-0"><Plus className="h-4 w-4" /> Add</button></div>
          </form>
          <form action={createLessonAction} className="rounded-xl border border-slate-200 p-4">
            <input type="hidden" name="courseId" value={id} />
            <label className="label">New lesson</label>
            <div className="space-y-2">
              <select name="sectionId" required className="input">
                <option value="">Choose a section</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <input name="title" required className="input" placeholder="Lesson title" />
              <textarea name="content" className="input min-h-[100px]" placeholder="Lesson content" />
              <div className="grid grid-cols-2 gap-2">
                <input name="videoUrl" className="input" placeholder="Video URL (optional)" />
                <input name="durationMinutes" type="number" min={1} defaultValue={10} className="input" />
              </div>
              <UploadField name="attachmentUrl" label="Attachment (optional)" />
              <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="isPreview" /> Free preview</label>
              <button className="btn-primary btn-sm w-full">Add lesson</button>
            </div>
          </form>
        </div>
      </Card>

      <Card id="quizzes" className="scroll-mt-24 p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><FileText className="h-4 w-4" /> Quizzes and question banks</h2>
        <div className="mt-4 space-y-4">
          {quizzes.map((quiz) => {
            const qs = questions.filter((qq) => qq.quiz_id === quiz.id);
            return (
              <div key={quiz.id} className="rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5">
                  <p className="text-sm font-semibold">{quiz.title}</p>
                  <p className="text-xs text-slate-500">{qs.length} questions · {quiz.time_limit_minutes} min · pass {quiz.pass_score}% · {quiz.max_attempts} attempts</p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {qs.map((question) => (
                    <li key={question.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                      <div>
                        <p className="text-slate-700">{question.prompt}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{question.type} · {question.points} pt · answer: {question.correct_answer ?? "manual"}</p>
                      </div>
                      <form action={deleteQuestionAction}>
                        <input type="hidden" name="courseId" value={id} />
                        <input type="hidden" name="questionId" value={question.id} />
                        <button className="text-slate-400 hover:text-red-600" aria-label="Delete question"><Trash2 className="h-4 w-4" /></button>
                      </form>
                    </li>
                  ))}
                </ul>
                <details className="border-t border-slate-100 p-4">
                  <summary className="cursor-pointer text-xs font-semibold text-brand-600">Add a question</summary>
                  <form action={createQuestionAction} className="mt-3 space-y-3">
                    <input type="hidden" name="courseId" value={id} />
                    <input type="hidden" name="quizId" value={quiz.id} />
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="label">Type</label>
                        <select name="type" className="input"><option value="mcq">Multiple choice</option><option value="true_false">True / false</option><option value="short_answer">Short answer</option></select>
                      </div>
                      <div><label className="label">Points</label><input name="points" type="number" min={1} defaultValue={1} className="input" /></div>
                      <div><label className="label">Correct answer</label><input name="correctAnswer" className="input" placeholder="Exact text" /></div>
                    </div>
                    <div><label className="label">Question</label><input name="prompt" required className="input" /></div>
                    <div><label className="label">Options (one per line, multiple choice)</label><textarea name="options" className="input min-h-[80px]" /></div>
                    <div><label className="label">Explanation</label><input name="explanation" className="input" /></div>
                    <button className="btn-primary btn-sm">Add question</button>
                  </form>
                </details>
              </div>
            );
          })}
          {!quizzes.length ? <p className="text-sm text-slate-500">No quizzes yet.</p> : null}
        </div>
        <form action={createQuizAction} className="mt-6 rounded-xl border border-slate-200 p-4">
          <input type="hidden" name="courseId" value={id} />
          <label className="label">New quiz</label>
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="title" required className="input" placeholder="Quiz title" />
            <input name="description" className="input" placeholder="Short description" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div><label className="label">Time limit (min)</label><input name="timeLimit" type="number" min={1} defaultValue={20} className="input" /></div>
            <div><label className="label">Pass score (%)</label><input name="passScore" type="number" min={0} max={100} defaultValue={70} className="input" /></div>
            <div><label className="label">Max attempts</label><input name="maxAttempts" type="number" min={1} defaultValue={3} className="input" /></div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="shuffle" defaultChecked /> Randomise question order per attempt</label>
          <button className="btn-primary btn-sm mt-3">Create quiz</button>
        </form>
      </Card>

      <Card id="assignments" className="scroll-mt-24 p-6">
        <h2 className="text-base font-bold">Assignments</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {assignments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="font-medium text-ink">{a.title}</span>
              <span className="text-xs text-slate-500">{a.max_points} points · due {formatDate(a.due_at)}</span>
            </li>
          ))}
          {!assignments.length ? <li className="py-2 text-sm text-slate-500">No assignments yet.</li> : null}
        </ul>
        <form action={createAssignmentAction} className="mt-4 rounded-xl border border-slate-200 p-4">
          <input type="hidden" name="courseId" value={id} />
          <label className="label">New assignment</label>
          <input name="title" required className="input" placeholder="Assignment title" />
          <textarea name="description" className="input mt-2 min-h-[90px]" placeholder="What students must submit" />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div><label className="label">Due date</label><input name="dueAt" type="date" className="input" /></div>
            <div><label className="label">Max points</label><input name="maxPoints" type="number" min={1} defaultValue={100} className="input" /></div>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="allowFile" defaultChecked /> Allow file upload</label>
          <button className="btn-primary btn-sm mt-3">Create assignment</button>
        </form>
      </Card>

      <Card id="announcements" className="scroll-mt-24 p-6">
        <h2 className="text-base font-bold">Announcements</h2>
        <ul className="mt-3 space-y-3">
          {announcements.map((a) => (
            <li key={a.id} className="rounded-xl bg-slate-50 p-3">
              <p className="text-sm font-semibold text-ink">{a.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{a.body}</p>
              <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(a.created_at)}</p>
            </li>
          ))}
          {!announcements.length ? <li className="text-sm text-slate-500">No announcements yet.</li> : null}
        </ul>
        <form action={createAnnouncementAction} className="mt-4 space-y-2">
          <input type="hidden" name="courseId" value={id} />
          <input name="title" required className="input" placeholder="Announcement title" />
          <textarea name="body" className="input min-h-[80px]" placeholder="Message to every enrolled student" />
          <button className="btn-primary btn-sm">Post announcement</button>
        </form>
      </Card>

      <Card id="students" className="scroll-mt-24">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold"><Users className="h-4 w-4" /> Students</h2>
          <span className="text-xs text-slate-500">{students.length} enrolled</span>
        </div>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>Student</th><th>Progress</th><th>Avg score</th><th>Status</th><th>Enrolled</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td><p className="font-medium text-ink">{s.name}</p><p className="text-xs text-slate-500">{s.email}</p></td>
                  <td className="min-w-[140px]"><ProgressBar value={pct(Number(s.completed), totalLessons || 1)} /><span className="mt-1 block text-[11px] text-slate-500">{s.completed}/{totalLessons}</span></td>
                  <td>{s.avg_score ? <ScorePill score={Number(s.avg_score)} max={100} /> : "—"}</td>
                  <td><Badge tone={s.status === "completed" ? "green" : "slate"}>{s.status}</Badge></td>
                  <td>{formatDate(s.enrolled_at)}</td>
                </tr>
              ))}
              {!students.length ? <tr><td colSpan={5} className="text-center text-slate-500">No students yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      <Card id="ai" className="scroll-mt-24 p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><Sparkles className="h-4 w-4 text-brand-500" /> AI drafts awaiting review</h2>
        <p className="mt-1 text-xs text-slate-500">AI-generated content is never shown to students until a human approves it.</p>
        <ul className="mt-4 space-y-3">
          {aiDrafts.map((draft) => (
            <li key={draft.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{draft.kind.replace("_", " ")} · {draft.author}</p>
                <Badge tone={draft.status === "approved" ? "green" : draft.status === "rejected" ? "red" : "amber"}>{draft.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">Prompt: {truncate(draft.prompt, 120)}</p>
              <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-xs leading-5 text-slate-700">{truncate(draft.output, 1200)}</p>
              {draft.status === "pending" ? (
                <div className="mt-2 flex gap-2">
                  <form action={reviewAiGenerationAction}><input type="hidden" name="generationId" value={draft.id} /><input type="hidden" name="courseId" value={id} /><input type="hidden" name="decision" value="approve" /><button className="btn-primary btn-sm">Approve</button></form>
                  <form action={reviewAiGenerationAction}><input type="hidden" name="generationId" value={draft.id} /><input type="hidden" name="courseId" value={id} /><input type="hidden" name="decision" value="reject" /><button className="btn-ghost btn-sm">Reject</button></form>
                </div>
              ) : null}
            </li>
          ))}
          {!aiDrafts.length ? <li className="text-sm text-slate-500">No AI drafts for this course yet.</li> : null}
        </ul>
      </Card>
    </div>
  );
}
