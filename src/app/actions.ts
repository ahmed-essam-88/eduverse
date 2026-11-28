"use server";

import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { q, q1, count } from "@/lib/db";
import {
  createSession, destroySession, getCurrentUser, hashPassword, homeFor, requireUser, sha256, verifyPassword
} from "@/lib/auth";
import { audit, notify, setSetting } from "@/lib/activity";
import { canManageCourse, enrollUser, getCourseById, recomputeCourseDuration, syncCompletion } from "@/lib/course";
import { registerSchema, loginSchema } from "@/lib/schemas";
import { slugify } from "@/lib/utils";

const now = () => new Date().toISOString();
const str = (fd: FormData, key: string): string => String(fd.get(key) ?? "").trim();
const num = (fd: FormData, key: string): number => Number(fd.get(key) ?? 0);

function fail(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}

/* ------------------------------------------------------------------ auth */

const attempts = new Map<string, { count: number; at: number }>();

export async function registerAction(fd: FormData): Promise<void> {
  const parsed = registerSchema.safeParse({
    name: str(fd, "name"),
    email: str(fd, "email"),
    password: str(fd, "password"),
    role: str(fd, "role") === "instructor" ? "instructor" : "student"
  });
  if (!parsed.success) fail("/register", parsed.error.issues[0]?.message ?? "Check your details");
  const input = parsed.data;
  const existing = await q1("SELECT id FROM users WHERE email = ?", [input.email]);
  if (existing) fail("/register", "An account with this email already exists");
  const id = crypto.randomUUID();
  const ownerEmail = (process.env.OWNER_EMAIL || "hmada12hoka@gmail.com").toLowerCase();
  const role = input.email === ownerEmail ? "super_admin" : input.role;
  const requireVerification = process.env.REQUIRE_EMAIL_VERIFICATION === "true";
  const token = crypto.randomBytes(24).toString("base64url");
  await q(
    "INSERT INTO users (id, email, password_hash, name, role, status, email_verified, verification_token, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    [id, input.email, await hashPassword(input.password), input.name, role, "active", requireVerification ? 0 : 1, token, now(), now()]
  );
  const free = await q1<{ id: string }>("SELECT id FROM plans WHERE slug = 'free'");
  if (free) await q("UPDATE users SET plan_id = ? WHERE id = ?", [free.id, id]);
  await createSession(id);
  await notify(id, "welcome", "Welcome to EDUVERSE", "Browse the catalogue and enrol in your first course.", "/courses");
  await audit(id, "user.registered", "user", id, { role });
  redirect(homeFor(role));
}

export async function loginAction(fd: FormData): Promise<void> {
  const parsed = loginSchema.safeParse({ email: str(fd, "email"), password: str(fd, "password") });
  if (!parsed.success) fail("/login", parsed.error.issues[0]?.message ?? "Check your details");
  const key = parsed.data.email;
  const entry = attempts.get(key);
  if (entry && entry.count >= 8 && Date.now() - entry.at < 15 * 60_000) {
    fail("/login", "Too many attempts. Try again in 15 minutes.");
  }
  const user = await q1<{ id: string; password_hash: string; role: string; status: string }>("SELECT id, password_hash, role, status FROM users WHERE email = ?", [key]);
  if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
    attempts.set(key, { count: (entry?.count ?? 0) + 1, at: Date.now() });
    fail("/login", "Email or password is incorrect");
  }
  if (user.status !== "active") fail("/login", "This account is suspended. Contact the platform administrator.");
  attempts.delete(key);
  await createSession(user.id);
  await audit(user.id, "user.login", "user", user.id);
  redirect(homeFor(user.role));
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) await audit(user.id, "user.logout", "user", user.id);
  await destroySession();
  redirect("/");
}

export async function requestPasswordResetAction(fd: FormData): Promise<void> {
  const email = str(fd, "email").toLowerCase();
  const user = await q1<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);
  if (user) {
    const token = crypto.randomBytes(24).toString("base64url");
    await q("UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?", [sha256(token), new Date(Date.now() + 3600_000).toISOString(), user.id]);
    const link = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
    console.info(`[EDUVERSE] Password reset link for ${email}: ${link}`);
  }
  redirect("/forgot-password?sent=1");
}

export async function resetPasswordAction(fd: FormData): Promise<void> {
  const token = str(fd, "token");
  const password = str(fd, "password");
  if (password.length < 8) fail(`/reset-password?token=${token}`, "Password must be at least 8 characters");
  const user = await q1<{ id: string; reset_expires: string | null }>("SELECT id, reset_expires FROM users WHERE reset_token = ?", [sha256(token)]);
  if (!user || !user.reset_expires || new Date(user.reset_expires).getTime() < Date.now()) {
    fail("/forgot-password", "That reset link is invalid or has expired");
  }
  await q("UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL, updated_at = ? WHERE id = ?", [await hashPassword(password), now(), user.id]);
  await q("DELETE FROM sessions WHERE user_id = ?", [user.id]);
  await audit(user.id, "user.password_reset", "user", user.id);
  redirect("/login?reset=1");
}

export async function updateProfileAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const name = str(fd, "name");
  if (name.length < 2) fail("/dashboard/settings", "Enter your full name");
  await q("UPDATE users SET name = ?, headline = ?, bio = ?, updated_at = ? WHERE id = ?", [
    name, str(fd, "headline") || null, str(fd, "bio") || null, now(), user.id
  ]);
  await audit(user.id, "user.profile_updated", "user", user.id);
  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?saved=1");
}

export async function changePasswordAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const current = str(fd, "current");
  const next = str(fd, "password");
  if (next.length < 8) fail("/dashboard/settings", "New password must be at least 8 characters");
  const row = await q1<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!row || !(await verifyPassword(current, row.password_hash))) fail("/dashboard/settings", "Current password is incorrect");
  await q("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [await hashPassword(next), now(), user.id]);
  await q("DELETE FROM sessions WHERE user_id = ?", [user.id]);
  await createSession(user.id);
  await audit(user.id, "user.password_changed", "user", user.id);
  redirect("/dashboard/settings?saved=1");
}

/* --------------------------------------------------------------- student */

export async function enrollAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const courseId = str(fd, "courseId");
  const course = await getCourseById(courseId);
  if (!course || course.status !== "published") fail("/courses", "This course is not available");
  await enrollUser(user.id, courseId);
  await audit(user.id, "course.enrolled", "course", courseId);
  redirect(`/learn/${courseId}`);
}

export async function completeLessonAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const lessonId = str(fd, "lessonId");
  const courseId = str(fd, "courseId");
  const done = str(fd, "done") === "1";
  const existing = await q1<{ id: string }>("SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", [user.id, lessonId]);
  const timestamp = now();
  if (existing) {
    await q("UPDATE lesson_progress SET completed_at = ?, updated_at = ? WHERE id = ?", [done ? timestamp : null, timestamp, existing.id]);
  } else {
    await q("INSERT INTO lesson_progress (id, user_id, course_id, lesson_id, completed_at, bookmarked, updated_at) VALUES (?,?,?,?,?,?,?)", [
      crypto.randomUUID(), user.id, courseId, lessonId, done ? timestamp : null, 0, timestamp
    ]);
  }
  await q("UPDATE enrollments SET last_activity_at = ? WHERE user_id = ? AND course_id = ?", [timestamp, user.id, courseId]);
  if (done) await syncCompletion(user.id, courseId);
  revalidatePath(`/learn/${courseId}`);
  redirect(`/learn/${courseId}?lesson=${lessonId}`);
}

export async function bookmarkLessonAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const lessonId = str(fd, "lessonId");
  const courseId = str(fd, "courseId");
  const existing = await q1<{ id: string; bookmarked: number }>("SELECT id, bookmarked FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", [user.id, lessonId]);
  if (existing) {
    await q("UPDATE lesson_progress SET bookmarked = ?, updated_at = ? WHERE id = ?", [existing.bookmarked ? 0 : 1, now(), existing.id]);
  } else {
    await q("INSERT INTO lesson_progress (id, user_id, course_id, lesson_id, bookmarked, updated_at) VALUES (?,?,?,?,?,?)", [crypto.randomUUID(), user.id, courseId, lessonId, 1, now()]);
  }
  redirect(`/learn/${courseId}?lesson=${lessonId}`);
}

export async function submitAssignmentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const assignmentId = str(fd, "assignmentId");
  const assignment = await q1<{ id: string; course_id: string; title: string; max_points: number }>("SELECT id, course_id, title, max_points FROM assignments WHERE id = ?", [assignmentId]);
  if (!assignment) fail("/dashboard/assignments", "Assignment not found");
  const content = str(fd, "content");
  const fileUrl = str(fd, "fileUrl") || null;
  if (!content && !fileUrl) fail(`/learn/${assignment.course_id}/assignment/${assignmentId}`, "Add your answer or a file before submitting");
  const existing = await q1<{ id: string; status: string }>("SELECT id, status FROM submissions WHERE assignment_id = ? AND user_id = ?", [assignmentId, user.id]);
  if (existing && existing.status === "graded") fail(`/learn/${assignment.course_id}/assignment/${assignmentId}`, "This submission has already been graded");
  if (existing) {
    await q("UPDATE submissions SET content = ?, file_url = ?, submitted_at = ?, status = 'submitted', grade = NULL, feedback = NULL, graded_at = NULL, graded_by = NULL WHERE id = ?", [content || null, fileUrl, now(), existing.id]);
  } else {
    await q("INSERT INTO submissions (id, assignment_id, user_id, content, file_url, submitted_at, status) VALUES (?,?,?,?,?,?,?)", [
      crypto.randomUUID(), assignmentId, user.id, content || null, fileUrl, now(), "submitted"
    ]);
  }
  const course = await q1<{ instructor_id: string; title: string }>("SELECT instructor_id, title FROM courses WHERE id = ?", [assignment.course_id]);
  if (course) await notify(course.instructor_id, "submission", "New submission", `A student submitted "${assignment.title}".`, `/instructor/grading`);
  await audit(user.id, "assignment.submitted", "assignment", assignmentId);
  redirect(`/learn/${assignment.course_id}/assignment/${assignmentId}?submitted=1`);
}

export async function startAttemptAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const quizId = str(fd, "quizId");
  const quiz = await q1<{ id: string; course_id: string; time_limit_minutes: number; max_attempts: number; status: string }>(
    "SELECT id, course_id, time_limit_minutes, max_attempts, status FROM quizzes WHERE id = ?", [quizId]
  );
  if (!quiz || quiz.status !== "published") fail("/dashboard", "Quiz not found");
  const used = await count("SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id = ? AND user_id = ?", [quizId, user.id]);
  if (used >= quiz.max_attempts) fail(`/learn/${quiz.course_id}/quiz/${quizId}`, "You have used all attempts for this quiz");
  const open = await q1<{ id: string }>("SELECT id FROM quiz_attempts WHERE quiz_id = ? AND user_id = ? AND status = 'in_progress'", [quizId, user.id]);
  if (open) redirect(`/learn/${quiz.course_id}/quiz/${quizId}?attempt=${open.id}`);
  const id = crypto.randomUUID();
  await q("INSERT INTO quiz_attempts (id, quiz_id, user_id, started_at, expires_at, status) VALUES (?,?,?,?,?,?)", [
    id, quizId, user.id, now(), new Date(Date.now() + quiz.time_limit_minutes * 60_000).toISOString(), "in_progress"
  ]);
  redirect(`/learn/${quiz.course_id}/quiz/${quizId}?attempt=${id}`);
}

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await q("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", [now(), user.id]);
  revalidatePath("/dashboard");
}

/* ------------------------------------------------------------ instructor */

async function ownedCourse(courseId: string) {
  const user = await requireUser();
  const course = await getCourseById(courseId);
  if (!course) redirect("/instructor/courses");
  if (!canManageCourse(user, course)) redirect("/dashboard?error=forbidden");
  return { user, course };
}

export async function createCourseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (user.role !== "instructor" && user.role !== "super_admin" && user.role !== "institution_admin") redirect("/dashboard?error=forbidden");
  const title = str(fd, "title");
  if (title.length < 4) fail("/instructor/courses/new", "Give the course a title of at least 4 characters");
  const id = crypto.randomUUID();
  let slug = slugify(title);
  if (await q1("SELECT id FROM courses WHERE slug = ?", [slug])) slug = `${slug}-${id.slice(0, 6)}`;
  await q(
    `INSERT INTO courses (id, slug, title, subtitle, description, category_id, instructor_id, institution_id, level, language, status, price_cents, currency, outcomes, requirements, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, slug, title, str(fd, "subtitle") || null, str(fd, "description") || null, str(fd, "categoryId") || null, user.id, user.institution_id,
      str(fd, "level") || "beginner", str(fd, "language") || "en", "draft", num(fd, "priceCents") || 0, "USD",
      JSON.stringify(str(fd, "outcomes").split("\n").map((s) => s.trim()).filter(Boolean)), str(fd, "requirements") || null, now(), now()]
  );
  await audit(user.id, "course.created", "course", id, { title });
  redirect(`/instructor/courses/${id}`);
}

export async function updateCourseAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user, course } = await ownedCourse(courseId);
  const title = str(fd, "title");
  if (title.length < 4) fail(`/instructor/courses/${courseId}`, "Title is too short");
  await q(
    `UPDATE courses SET title = ?, subtitle = ?, description = ?, category_id = ?, level = ?, price_cents = ?, outcomes = ?, requirements = ?, cover_url = ?, promo_video_url = ?, updated_at = ? WHERE id = ?`,
    [title, str(fd, "subtitle") || null, str(fd, "description") || null, str(fd, "categoryId") || null, str(fd, "level") || course.level,
      num(fd, "priceCents") || 0, JSON.stringify(str(fd, "outcomes").split("\n").map((s) => s.trim()).filter(Boolean)),
      str(fd, "requirements") || null, str(fd, "coverUrl") || null, str(fd, "promoVideoUrl") || null, now(), courseId]
  );
  await audit(user.id, "course.updated", "course", courseId);
  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(`/instructor/courses/${courseId}?saved=1`);
}

export async function publishCourseAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const lessons = await count("SELECT COUNT(*) AS n FROM lessons WHERE course_id = ?", [courseId]);
  if (!lessons) fail(`/instructor/courses/${courseId}`, "Add at least one lesson before publishing");
  await q("UPDATE courses SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?", [now(), now(), courseId]);
  await audit(user.id, "course.published", "course", courseId);
  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(`/instructor/courses/${courseId}?saved=1`);
}

export async function unpublishCourseAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  await q("UPDATE courses SET status = 'draft', updated_at = ? WHERE id = ?", [now(), courseId]);
  await audit(user.id, "course.unpublished", "course", courseId);
  redirect(`/instructor/courses/${courseId}`);
}

export async function createSectionAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const title = str(fd, "title");
  if (!title) fail(`/instructor/courses/${courseId}`, "Section title is required");
  const position = (await count("SELECT COUNT(*) AS n FROM sections WHERE course_id = ?", [courseId])) + 1;
  await q("INSERT INTO sections (id, course_id, title, position) VALUES (?,?,?,?)", [crypto.randomUUID(), courseId, title, position]);
  await audit(user.id, "section.created", "course", courseId);
  redirect(`/instructor/courses/${courseId}#curriculum`);
}

export async function createLessonAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const sectionId = str(fd, "sectionId");
  const section = await q1("SELECT id FROM sections WHERE id = ? AND course_id = ?", [sectionId, courseId]);
  if (!section) fail(`/instructor/courses/${courseId}`, "Choose a section for the lesson");
  const title = str(fd, "title");
  if (!title) fail(`/instructor/courses/${courseId}`, "Lesson title is required");
  const position = (await count("SELECT COUNT(*) AS n FROM lessons WHERE course_id = ?", [courseId])) + 1;
  await q(
    "INSERT INTO lessons (id, course_id, section_id, title, content, video_url, attachment_url, attachment_name, duration_minutes, position, is_preview, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
    [crypto.randomUUID(), courseId, sectionId, title, str(fd, "content") || null, str(fd, "videoUrl") || null, str(fd, "attachmentUrl") || null,
      str(fd, "attachmentName") || null, num(fd, "durationMinutes") || 10, position, str(fd, "isPreview") === "on" ? 1 : 0, now()]
  );
  await recomputeCourseDuration(courseId);
  await audit(user.id, "lesson.created", "course", courseId, { title });
  redirect(`/instructor/courses/${courseId}#curriculum`);
}

export async function updateLessonAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const lessonId = str(fd, "lessonId");
  const { user } = await ownedCourse(courseId);
  await q(
    "UPDATE lessons SET title = ?, content = ?, video_url = ?, attachment_url = ?, attachment_name = ?, duration_minutes = ?, is_preview = ? WHERE id = ? AND course_id = ?",
    [str(fd, "title"), str(fd, "content") || null, str(fd, "videoUrl") || null, str(fd, "attachmentUrl") || null, str(fd, "attachmentName") || null,
      num(fd, "durationMinutes") || 10, str(fd, "isPreview") === "on" ? 1 : 0, lessonId, courseId]
  );
  await recomputeCourseDuration(courseId);
  await audit(user.id, "lesson.updated", "lesson", lessonId);
  redirect(`/instructor/courses/${courseId}#curriculum`);
}

export async function deleteLessonAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const lessonId = str(fd, "lessonId");
  const { user } = await ownedCourse(courseId);
  await q("DELETE FROM lessons WHERE id = ? AND course_id = ?", [lessonId, courseId]);
  await recomputeCourseDuration(courseId);
  await audit(user.id, "lesson.deleted", "lesson", lessonId);
  redirect(`/instructor/courses/${courseId}#curriculum`);
}

export async function createQuizAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const title = str(fd, "title");
  if (!title) fail(`/instructor/courses/${courseId}`, "Quiz title is required");
  const id = crypto.randomUUID();
  await q("INSERT INTO quizzes (id, course_id, lesson_id, title, description, time_limit_minutes, pass_score, max_attempts, shuffle, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [
    id, courseId, str(fd, "lessonId") || null, title, str(fd, "description") || null, num(fd, "timeLimit") || 20, num(fd, "passScore") || 70,
    num(fd, "maxAttempts") || 3, str(fd, "shuffle") === "on" ? 1 : 0, "published", user.id, now()
  ]);
  await audit(user.id, "quiz.created", "quiz", id);
  redirect(`/instructor/courses/${courseId}#quizzes`);
}

export async function createQuestionAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const quizId = str(fd, "quizId");
  const quiz = await q1("SELECT id FROM quizzes WHERE id = ? AND course_id = ?", [quizId, courseId]);
  if (!quiz) fail(`/instructor/courses/${courseId}`, "Quiz not found");
  const type = str(fd, "type") || "mcq";
  const options = type === "true_false" ? ["true", "false"] : str(fd, "options").split("\n").map((s) => s.trim()).filter(Boolean);
  if (type === "mcq" && options.length < 2) fail(`/instructor/courses/${courseId}`, "Add at least two answer options, one per line");
  const prompt = str(fd, "prompt");
  if (!prompt) fail(`/instructor/courses/${courseId}`, "Question text is required");
  const position = (await count("SELECT COUNT(*) AS n FROM questions WHERE quiz_id = ?", [quizId])) + 1;
  await q("INSERT INTO questions (id, quiz_id, type, prompt, options, correct_answer, points, explanation, position, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
    crypto.randomUUID(), quizId, type, prompt, JSON.stringify(options), str(fd, "correctAnswer"), num(fd, "points") || 1,
    str(fd, "explanation") || null, position, now()
  ]);
  await audit(user.id, "question.created", "quiz", quizId);
  redirect(`/instructor/courses/${courseId}#quizzes`);
}

export async function deleteQuestionAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  await q("DELETE FROM questions WHERE id = ?", [str(fd, "questionId")]);
  await audit(user.id, "question.deleted", "question", str(fd, "questionId"));
  redirect(`/instructor/courses/${courseId}#quizzes`);
}

export async function createAssignmentAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user } = await ownedCourse(courseId);
  const title = str(fd, "title");
  if (!title) fail(`/instructor/courses/${courseId}`, "Assignment title is required");
  await q("INSERT INTO assignments (id, course_id, lesson_id, title, description, due_at, max_points, allow_file, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
    crypto.randomUUID(), courseId, str(fd, "lessonId") || null, title, str(fd, "description") || null, str(fd, "dueAt") || null,
    num(fd, "maxPoints") || 100, str(fd, "allowFile") === "on" ? 1 : 0, user.id, now()
  ]);
  await audit(user.id, "assignment.created", "course", courseId);
  redirect(`/instructor/courses/${courseId}#assignments`);
}

export async function createAnnouncementAction(fd: FormData): Promise<void> {
  const courseId = str(fd, "courseId");
  const { user, course } = await ownedCourse(courseId);
  const title = str(fd, "title");
  if (!title) fail(`/instructor/courses/${courseId}`, "Announcement title is required");
  await q("INSERT INTO announcements (id, course_id, author_id, title, body, created_at) VALUES (?,?,?,?,?,?)", [
    crypto.randomUUID(), courseId, user.id, title, str(fd, "body") || "", now()
  ]);
  const students = await q<{ user_id: string }>("SELECT user_id FROM enrollments WHERE course_id = ?", [courseId]);
  for (const student of students) {
    await notify(student.user_id, "announcement", title, `${course.title}: ${str(fd, "body").slice(0, 120)}`, `/learn/${courseId}`);
  }
  await audit(user.id, "announcement.created", "course", courseId);
  redirect(`/instructor/courses/${courseId}#announcements`);
}

export async function gradeSubmissionAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const submissionId = str(fd, "submissionId");
  const submission = await q1<{ id: string; user_id: string; assignment_id: string; course_id: string; max_points: number; title: string }>(
    `SELECT s.id, s.user_id, s.assignment_id, a.course_id, a.max_points, a.title
     FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = ?`, [submissionId]
  );
  if (!submission) redirect("/instructor/grading");
  const course = await getCourseById(submission.course_id);
  if (!course || !canManageCourse(user, course)) redirect("/dashboard?error=forbidden");
  const grade = Math.max(0, Math.min(submission.max_points, num(fd, "grade")));
  await q("UPDATE submissions SET grade = ?, feedback = ?, status = 'graded', graded_by = ?, graded_at = ? WHERE id = ?", [
    grade, str(fd, "feedback") || null, user.id, now(), submissionId
  ]);
  await notify(submission.user_id, "grade", "Assignment graded", `${submission.title}: ${grade}/${submission.max_points}`, `/learn/${submission.course_id}/assignment/${submission.assignment_id}`);
  await audit(user.id, "submission.graded", "submission", submissionId, { grade });
  redirect("/instructor/grading?saved=1");
}

export async function gradeShortAnswerAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const attemptId = str(fd, "attemptId");
  const answerId = str(fd, "answerId");
  const attempt = await q1<{ id: string; quiz_id: string; user_id: string; course_id: string }>(
    "SELECT a.id, a.quiz_id, a.user_id, qz.course_id FROM quiz_attempts a JOIN quizzes qz ON qz.id = a.quiz_id WHERE a.id = ?", [attemptId]
  );
  if (!attempt) redirect("/instructor/grading");
  const course = await getCourseById(attempt.course_id);
  if (!course || !canManageCourse(user, course)) redirect("/dashboard?error=forbidden");
  const answer = await q1<{ id: string; question_id: string }>("SELECT id, question_id FROM quiz_answers WHERE id = ? AND attempt_id = ?", [answerId, attemptId]);
  if (!answer) redirect("/instructor/grading");
  const question = await q1<{ points: number }>("SELECT points FROM questions WHERE id = ?", [answer.question_id]);
  const points = Math.max(0, Math.min(Number(question?.points ?? 1), num(fd, "points")));
  await q("UPDATE quiz_answers SET points_awarded = ?, is_correct = ?, feedback = ?, graded_by = ? WHERE id = ?", [
    points, points > 0 ? 1 : 0, str(fd, "feedback") || null, user.id, answerId
  ]);
  const totals = await q1<{ score: number; max_score: number }>(
    "SELECT COALESCE(SUM(points_awarded),0) AS score, (SELECT COALESCE(SUM(points),0) FROM questions WHERE quiz_id = ?) AS max_score FROM quiz_answers WHERE attempt_id = ?",
    [attempt.quiz_id, attemptId]
  );
  const pending = await count("SELECT COUNT(*) AS n FROM quiz_answers WHERE attempt_id = ? AND points_awarded IS NULL", [attemptId]);
  await q("UPDATE quiz_attempts SET score = ?, max_score = ?, status = ?, graded_at = ?, graded_by = ? WHERE id = ?", [
    Number(totals?.score ?? 0), Number(totals?.max_score ?? 0), pending ? "submitted" : "graded", pending ? null : now(), user.id, attemptId
  ]);
  if (!pending) {
    await syncCompletion(attempt.user_id, attempt.course_id);
    await notify(attempt.user_id, "grade", "Quiz graded", "Your written answers have been graded.", `/learn/${attempt.course_id}/quiz/${attempt.quiz_id}/result/${attemptId}`);
  }
  await audit(user.id, "attempt.graded", "attempt", attemptId);
  redirect("/instructor/grading?saved=1");
}

export async function reviewAiGenerationAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (user.role === "student") redirect("/dashboard?error=forbidden");
  const id = str(fd, "generationId");
  const decision = str(fd, "decision") === "approve" ? "approved" : "rejected";
  await q("UPDATE ai_generations SET status = ?, reviewed_by = ? WHERE id = ?", [decision, user.id, id]);
  await audit(user.id, `ai.${decision}`, "ai_generation", id);
  redirect(`/instructor/courses/${str(fd, "courseId")}?saved=1`);
}

/* ----------------------------------------------------------------- admin */

async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "super_admin" && user.role !== "institution_admin") redirect("/dashboard?error=forbidden");
  return user;
}

export async function updateUserAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = str(fd, "userId");
  const role = str(fd, "role");
  const status = str(fd, "status");
  if (admin.role === "institution_admin" && role === "super_admin") fail("/admin/users", "Institution admins cannot grant super admin access");
  const target = await q1<{ id: string; role: string }>("SELECT id, role FROM users WHERE id = ?", [userId]);
  if (!target) fail("/admin/users", "User not found");
  if (target.id === admin.id && status !== "active") fail("/admin/users", "You cannot suspend your own account");
  await q("UPDATE users SET role = ?, status = ?, updated_at = ? WHERE id = ?", [role, status, now(), userId]);
  if (status !== "active") await q("DELETE FROM sessions WHERE user_id = ?", [userId]);
  await audit(admin.id, "admin.user_updated", "user", userId, { role, status });
  redirect("/admin/users?saved=1");
}

export async function createCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const name = str(fd, "name");
  if (!name) fail("/admin/settings", "Category name is required");
  const slug = slugify(name);
  if (await q1("SELECT id FROM categories WHERE slug = ?", [slug])) fail("/admin/settings", "That category already exists");
  await q("INSERT INTO categories (id, name, slug, icon, created_at) VALUES (?,?,?,?,?)", [crypto.randomUUID(), name, slug, str(fd, "icon") || null, now()]);
  await audit(admin.id, "category.created", "category", slug);
  redirect("/admin/settings?saved=1");
}

export async function deleteCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "categoryId");
  await q("UPDATE courses SET category_id = NULL WHERE category_id = ?", [id]);
  await q("DELETE FROM categories WHERE id = ?", [id]);
  await audit(admin.id, "category.deleted", "category", id);
  redirect("/admin/settings?saved=1");
}

export async function savePlanAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "planId");
  const name = str(fd, "name");
  if (!name) fail("/admin/payments", "Plan name is required");
  if (id) {
    await q("UPDATE plans SET name = ?, price_cents = ?, ai_quota = ?, active = ? WHERE id = ?", [
      name, num(fd, "priceCents"), num(fd, "aiQuota") || 25, str(fd, "active") === "on" ? 1 : 0, id
    ]);
    await audit(admin.id, "plan.updated", "plan", id);
  } else {
    await q("INSERT INTO plans (id, name, slug, price_cents, currency, interval, features, ai_quota, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
      crypto.randomUUID(), name, slugify(name), num(fd, "priceCents"), "USD", "month", JSON.stringify(str(fd, "features").split("\n").filter(Boolean)), num(fd, "aiQuota") || 25, 1, now()
    ]);
  }
  redirect("/admin/payments?saved=1");
}

export async function verifyPaymentAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const paymentId = str(fd, "paymentId");
  const decision = str(fd, "decision");
  const payment = await q1<{ id: string; user_id: string; plan_id: string | null; amount_cents: number; status: string }>(
    "SELECT id, user_id, plan_id, amount_cents, status FROM payments WHERE id = ?", [paymentId]
  );
  if (!payment) fail("/admin/payments", "Payment not found");
  if (payment.status !== "pending") fail("/admin/payments", "This payment was already reviewed");
  if (decision === "verify") {
    await q("UPDATE payments SET status = 'verified', verified_by = ?, verified_at = ?, invoice_no = ? WHERE id = ?", [
      admin.id, now(), `INV-${new Date().getFullYear()}-${paymentId.slice(0, 6).toUpperCase()}`, paymentId
    ]);
    if (payment.plan_id) {
      await q("UPDATE users SET plan_id = ? WHERE id = ?", [payment.plan_id, payment.user_id]);
      await q("INSERT INTO subscriptions (id, user_id, plan_id, status, started_at, current_period_end, created_at) VALUES (?,?,?,?,?,?,?)", [
        crypto.randomUUID(), payment.user_id, payment.plan_id, "active", now(), new Date(Date.now() + 30 * 86400_000).toISOString(), now()
      ]);
    }
    await notify(payment.user_id, "payment", "Payment verified", "Your plan is active. The invoice is available in your billing page.", "/dashboard/billing");
  } else {
    await q("UPDATE payments SET status = 'rejected', verified_by = ?, verified_at = ?, notes = ? WHERE id = ?", [
      admin.id, now(), str(fd, "notes") || null, paymentId
    ]);
    await notify(payment.user_id, "payment", "Payment could not be verified", str(fd, "notes") || "Please check the reference and submit again.", "/dashboard/billing");
  }
  await audit(admin.id, `payment.${decision}`, "payment", paymentId);
  redirect("/admin/payments?saved=1");
}

export async function submitPaymentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const planId = str(fd, "planId");
  const plan = await q1<{ id: string; price_cents: number; currency: string; name: string }>("SELECT id, price_cents, currency, name FROM plans WHERE id = ? AND active = 1", [planId]);
  if (!plan) fail("/dashboard/billing", "Plan not found");
  const reference = str(fd, "reference");
  if (reference.length < 3) fail("/dashboard/billing", "Enter the bank transfer reference");
  await q("INSERT INTO payments (id, user_id, plan_id, amount_cents, currency, method, reference, receipt_url, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
    crypto.randomUUID(), user.id, plan.id, plan.price_cents, plan.currency, str(fd, "method") || "manual_transfer", reference, str(fd, "receiptUrl") || null, "pending", now()
  ]);
  const admins = await q<{ id: string }>("SELECT id FROM users WHERE role = 'super_admin'");
  for (const admin of admins) await notify(admin.id, "payment", "New payment to verify", `${user.name} submitted a ${plan.name} payment.`, "/admin/payments");
  await audit(user.id, "payment.submitted", "plan", plan.id, { amount: plan.price_cents });
  redirect("/dashboard/billing?submitted=1");
}

export async function resolveReportAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "reportId");
  await q("UPDATE reports SET status = ?, resolution_note = ?, resolved_by = ? WHERE id = ?", [
    str(fd, "status") || "resolved", str(fd, "note") || null, admin.id, id
  ]);
  await audit(admin.id, "report.resolved", "report", id);
  redirect("/admin/reports?saved=1");
}

export async function reportContentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const reason = str(fd, "reason");
  if (reason.length < 5) fail(str(fd, "returnTo") || "/courses", "Describe the problem in a few words");
  await q("INSERT INTO reports (id, reporter_id, entity_type, entity_id, reason, status, created_at) VALUES (?,?,?,?,?,?,?)", [
    crypto.randomUUID(), user.id, str(fd, "entityType") || "course", str(fd, "entityId"), reason, "open", now()
  ]);
  await audit(user.id, "report.created", str(fd, "entityType"), str(fd, "entityId"));
  redirect(`${str(fd, "returnTo") || "/courses"}?reported=1`);
}

export async function saveSettingsAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (admin.role !== "super_admin") fail("/admin/settings", "Only the platform owner can change these settings");
  const keys = ["site.name", "site.tagline", "payments.instructions", "payments.bank_name", "payments.account_name", "payments.account_number", "ai.enabled", "certificates.base_url"];
  for (const key of keys) {
    if (fd.has(key)) await setSetting(key, str(fd, key));
  }
  await audit(admin.id, "settings.updated", "settings", null);
  redirect("/admin/settings?saved=1");
}
