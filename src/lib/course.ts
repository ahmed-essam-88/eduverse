import { q, q1, count } from "./db";
import { notify, audit } from "./activity";
import { certificateCode } from "./certificates";
import type { SessionUser } from "./auth";

export type CourseRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  category_id: string | null;
  category_name?: string | null;
  instructor_id: string;
  instructor_name?: string | null;
  institution_id: string | null;
  level: string;
  language: string;
  status: string;
  price_cents: number;
  currency: string;
  cover_url: string | null;
  promo_video_url: string | null;
  outcomes: string;
  requirements: string | null;
  duration_minutes: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  lesson_count?: number;
  student_count?: number;
  rating?: number;
};

export async function getCourseById(id: string): Promise<CourseRow | null> {
  return q1<CourseRow>(
    `SELECT c.*, cat.name AS category_name, u.name AS instructor_name,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
     FROM courses c
     LEFT JOIN categories cat ON cat.id = c.category_id
     LEFT JOIN users u ON u.id = c.instructor_id
     WHERE c.id = ?`,
    [id]
  );
}

export async function getCourseBySlug(slug: string): Promise<CourseRow | null> {
  return q1<CourseRow>(
    `SELECT c.*, cat.name AS category_name, u.name AS instructor_name,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
     FROM courses c
     LEFT JOIN categories cat ON cat.id = c.category_id
     LEFT JOIN users u ON u.id = c.instructor_id
     WHERE c.slug = ?`,
    [slug]
  );
}

export async function isEnrolled(userId: string, courseId: string): Promise<boolean> {
  const row = await q1("SELECT id FROM enrollments WHERE user_id = ? AND course_id = ? AND status <> 'dropped'", [userId, courseId]);
  return Boolean(row);
}

export async function courseProgress(userId: string, courseId: string): Promise<{ total: number; completed: number; percent: number; nextLesson: { id: string; title: string } | null }> {
  const total = await count("SELECT COUNT(*) AS n FROM lessons WHERE course_id = ?", [courseId]);
  const completed = await count(
    "SELECT COUNT(*) AS n FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id WHERE lp.user_id = ? AND lp.course_id = ? AND lp.completed_at IS NOT NULL",
    [userId, courseId]
  );
  const next = await q1<{ id: string; title: string }>(
    `SELECT l.id, l.title FROM lessons l
     LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
     WHERE l.course_id = ? AND (lp.completed_at IS NULL)
     ORDER BY l.position ASC LIMIT 1`,
    [userId, courseId]
  );
  return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0, nextLesson: next };
}

export async function enrollUser(userId: string, courseId: string): Promise<void> {
  const existing = await q1<{ id: string; status: string }>("SELECT id, status FROM enrollments WHERE user_id = ? AND course_id = ?", [userId, courseId]);
  const now = new Date().toISOString();
  if (existing) {
    await q("UPDATE enrollments SET status = 'active', last_activity_at = ? WHERE id = ?", [now, existing.id]);
    return;
  }
  await q("INSERT INTO enrollments (id, course_id, user_id, status, enrolled_at, last_activity_at) VALUES (?,?,?,?,?,?)", [
    crypto.randomUUID(),
    courseId,
    userId,
    "active",
    now,
    now
  ]);
  const course = await getCourseById(courseId);
  if (course) {
    await notify(userId, "enrollment", `Enrolled in ${course.title}`, "You can start learning right away.", `/learn/${courseId}`);
    await notify(course.instructor_id, "enrollment", "New student enrolled", `A student joined ${course.title}.`, `/instructor/courses/${courseId}`);
  }
}

export function canManageCourse(user: SessionUser, course: { instructor_id: string; institution_id: string | null }): boolean {
  if (user.role === "super_admin") return true;
  if (user.role === "institution_admin") {
    return !course.institution_id || course.institution_id === user.institution_id;
  }
  return user.role === "instructor" && course.instructor_id === user.id;
}

export async function bestQuizPercent(userId: string, courseId: string): Promise<{ average: number; passedAll: boolean; quizCount: number }> {
  const quizzes = await q<{ id: string; pass_score: number }>(
    "SELECT id, pass_score FROM quizzes WHERE course_id = ? AND status = 'published'",
    [courseId]
  );
  if (!quizzes.length) return { average: 100, passedAll: true, quizCount: 0 };
  let sum = 0;
  let passedAll = true;
  for (const quiz of quizzes) {
    const best = await q1<{ score: number; max_score: number }>(
      `SELECT score, max_score FROM quiz_attempts
       WHERE quiz_id = ? AND user_id = ? AND status IN ('submitted','graded') AND max_score > 0
       ORDER BY (CAST(score AS REAL) / max_score) DESC LIMIT 1`,
      [quiz.id, userId]
    );
    const percent = best ? Math.round((Number(best.score) / Number(best.max_score)) * 100) : 0;
    sum += percent;
    if (!best || percent < quiz.pass_score) passedAll = false;
  }
  return { average: Math.round(sum / quizzes.length), passedAll, quizCount: quizzes.length };
}

/** Recompute completion from real activity and issue a certificate when the course is genuinely finished. */
export async function syncCompletion(userId: string, courseId: string): Promise<{ completed: boolean; certificateCode: string | null }> {
  const progress = await courseProgress(userId, courseId);
  const quiz = await bestQuizPercent(userId, courseId);
  const completed = progress.total > 0 && progress.completed >= progress.total && quiz.passedAll;
  const enrollment = await q1<{ id: string; status: string }>("SELECT id, status FROM enrollments WHERE user_id = ? AND course_id = ?", [userId, courseId]);
  if (!completed) return { completed: false, certificateCode: null };
  if (enrollment && enrollment.status !== "completed") {
    await q("UPDATE enrollments SET status = 'completed', completed_at = ? WHERE id = ?", [new Date().toISOString(), enrollment.id]);
  }
  const existing = await q1<{ code: string }>("SELECT code FROM certificates WHERE user_id = ? AND course_id = ?", [userId, courseId]);
  if (existing) return { completed: true, certificateCode: existing.code };
  const code = certificateCode();
  await q("INSERT INTO certificates (id, code, user_id, course_id, issued_at, final_score) VALUES (?,?,?,?,?,?)", [
    crypto.randomUUID(),
    code,
    userId,
    courseId,
    new Date().toISOString(),
    quiz.average
  ]);
  const course = await getCourseById(courseId);
  await notify(userId, "certificate", "Certificate issued", `Your certificate for ${course?.title ?? "the course"} is ready.`, `/verify/${code}`);
  await audit(userId, "certificate.issued", "course", courseId, { code });
  return { completed: true, certificateCode: code };
}

export async function recomputeCourseDuration(courseId: string): Promise<void> {
  const total = await count("SELECT COALESCE(SUM(duration_minutes),0) AS n FROM lessons WHERE course_id = ?", [courseId]);
  await q("UPDATE courses SET duration_minutes = ?, updated_at = ? WHERE id = ?", [total, new Date().toISOString(), courseId]);
}
