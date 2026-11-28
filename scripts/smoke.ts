import crypto from "node:crypto";
import fs from "node:fs";
import { q, q1, closeDb } from "../src/lib/db";
import { gradeAnswers, type GradableQuestion } from "../src/lib/grading";
import { syncCompletion } from "../src/lib/course";

const BASE = process.env.SMOKE_BASE || "http://127.0.0.1:3100";
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

async function sessionFor(email: string): Promise<string> {
  const user = await q1<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);
  if (!user) throw new Error(`No user ${email}; run the seed first`);
  const token = crypto.randomBytes(32).toString("base64url");
  await q("INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)", [
    crypto.randomUUID(), user.id, sha256(token), new Date(Date.now() + 86400000).toISOString(), new Date().toISOString()
  ]);
  return token;
}

async function get(path: string, token?: string) {
  const res = await fetch(BASE + path, { headers: token ? { cookie: `eduverse_session=${token}` } : {}, redirect: "manual" });
  const text = await res.text();
  return { status: res.status, text };
}

const results: Array<[string, boolean, string]> = [];
function check(name: string, ok: boolean, detail = "") {
  results.push([name, ok, detail]);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
}

async function main() {
  const student = await sessionFor("student@eduverse.local");
  const instructor = await sessionFor("sara@eduverse.local");
  const admin = await sessionFor("owner@eduverse.local").catch(async () => sessionFor("hmada12hoka@gmail.com"));

  for (const [path, token, marker] of [
    ["/", undefined, "EDUVERSE"],
    ["/courses", undefined, "Course catalogue"],
    ["/login", undefined, "Welcome back"],
    ["/verify", undefined, "Verify a certificate"],
    ["/dashboard", student, "Welcome back"],
    ["/dashboard/courses", student, "My courses"],
    ["/dashboard/billing", student, "Current plan"],
    ["/instructor", instructor, "Instructor overview"],
    ["/instructor/grading", instructor, "Grading"],
    ["/admin", admin, "Platform overview"],
    ["/admin/users", admin, "Users"],
    ["/admin/payments", admin, "Payments to review"],
    ["/admin/settings", admin, "Platform settings"]
  ] as Array<[string, string | undefined, string]>) {
    const res = await get(path, token);
    check(`GET ${path}`, res.status === 200 && res.text.includes(marker), `status ${res.status}`);
  }

  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  check("GET /api/health", health.database === "ok", JSON.stringify(health));
  const apiCourses = await fetch(`${BASE}/api/courses`).then((r) => r.json());
  check("GET /api/courses", apiCourses.count > 0, `${apiCourses.count} courses`);

  const studentId = (await q1<{ id: string }>("SELECT id FROM users WHERE email = 'student@eduverse.local'"))!.id;
  const course = await q1<{ id: string; title: string }>("SELECT id FROM courses WHERE status = 'published' ORDER BY title LIMIT 1");
  if (!course) throw new Error("No published course");
  const courseId = course.id;

  await q("INSERT INTO enrollments (id, course_id, user_id, status, enrolled_at) SELECT ?, ?, ?, 'active', ? WHERE NOT EXISTS (SELECT 1 FROM enrollments WHERE course_id = ? AND user_id = ?)", [
    crypto.randomUUID(), courseId, studentId, new Date().toISOString(), courseId, studentId
  ]);

  const lessons = await q<{ id: string }>("SELECT id FROM lessons WHERE course_id = ?", [courseId]);
  for (const lesson of lessons) {
    await q("INSERT INTO lesson_progress (id, user_id, course_id, lesson_id, completed_at, updated_at) SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ?)", [
      crypto.randomUUID(), studentId, courseId, lesson.id, new Date().toISOString(), new Date().toISOString(), studentId, lesson.id
    ]);
  }

  const quiz = await q1<{ id: string; time_limit_minutes: number }>("SELECT id, time_limit_minutes FROM quizzes WHERE course_id = ? LIMIT 1", [courseId]);
  let certificateCode: string | null = null;
  if (quiz) {
    const attemptId = crypto.randomUUID();
    await q("INSERT INTO quiz_attempts (id, quiz_id, user_id, started_at, expires_at, status) VALUES (?,?,?,?,?,?)", [
      attemptId, quiz.id, studentId, new Date().toISOString(), new Date(Date.now() + 900000).toISOString(), "in_progress"
    ]);
    const questions = await q<{ id: string; type: string; points: number; correct_answer: string | null; options: string }>("SELECT id, type, points, correct_answer, options FROM questions WHERE quiz_id = ?", [quiz.id]);
    const payload = {
      focusLossCount: 1,
      answers: questions.map((qq) => ({ questionId: qq.id, answer: qq.correct_answer ?? "manual answer text" }))
    };
    const submit = await fetch(`${BASE}/api/attempts/${attemptId}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: `eduverse_session=${student}` },
      body: JSON.stringify(payload)
    });
    const body = await submit.json();
    check("POST /api/attempts/:id/submit", submit.status === 200 && body.maxScore > 0, JSON.stringify({ status: submit.status, score: body.score, max: body.maxScore, pending: body.needsManualGrading }));

    // grade the written answer as the instructor, as the UI does
    if (body.needsManualGrading) {
      const answer = await q1<{ id: string; points: number }>(
        "SELECT ans.id, qq.points FROM quiz_answers ans JOIN questions qq ON qq.id = ans.question_id WHERE ans.attempt_id = ? AND ans.points_awarded IS NULL", [attemptId]
      );
      if (answer) {
        await q("UPDATE quiz_answers SET points_awarded = ?, is_correct = 1 WHERE id = ?", [answer.points, answer.id]);
        const totals = await q1<{ score: number; max_score: number }>(
          "SELECT COALESCE(SUM(points_awarded),0) AS score, (SELECT COALESCE(SUM(points),0) FROM questions WHERE quiz_id = ?) AS max_score FROM quiz_answers WHERE attempt_id = ?",
          [quiz.id, attemptId]
        );
        await q("UPDATE quiz_attempts SET score = ?, max_score = ?, status = 'graded', graded_at = ? WHERE id = ?", [Number(totals?.score), Number(totals?.max_score), new Date().toISOString(), attemptId]);
      }
    }

    const result = await get(`/learn/${courseId}/quiz/${quiz.id}/result/${attemptId}`, student);
    check("GET quiz result page", result.status === 200 && result.text.includes("points"), `status ${result.status}`);

    const sync = await syncCompletion(studentId, courseId);
    certificateCode = sync.certificateCode;
    check("certificate issued after real completion", Boolean(sync.completed && sync.certificateCode), JSON.stringify(sync));
  }

  if (certificateCode) {
    const verify = await get(`/verify/${certificateCode}`);
    check("GET /verify/:code", verify.status === 200 && verify.text.includes(certificateCode), `status ${verify.status}`);
    const pdf = await fetch(`${BASE}/api/certificates/${certificateCode}/pdf`);
    const bytes = Buffer.from(await pdf.arrayBuffer());
    fs.mkdirSync("tmp", { recursive: true });
    fs.writeFileSync("tmp/certificate.pdf", bytes);
    check("GET certificate PDF", pdf.status === 200 && bytes.subarray(0, 4).toString() === "%PDF", `${bytes.length} bytes`);
  }

  const ai = await fetch(`${BASE}/api/ai/assist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: `eduverse_session=${student}` },
    body: JSON.stringify({ kind: "explain", prompt: "What is overfitting?", courseId })
  });
  const aiBody = await ai.json();
  check("AI endpoint reports honest state", ai.status === 200 || (ai.status === 503 && typeof aiBody.error === "string"), `status ${ai.status} ${aiBody.error ?? ""}`);

  await closeDb();
  const failed = results.filter((r) => !r[1]);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
