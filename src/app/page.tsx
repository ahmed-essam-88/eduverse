import Link from "next/link";
import { ArrowRight, Award, BookOpen, Brain, CheckCircle2, GraduationCap, LineChart, ShieldCheck, Sparkles, Users } from "lucide-react";
import { count, q } from "@/lib/db";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { CourseCard } from "@/components/ui";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { LangToggle } from "@/components/LangToggle";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const lang = await getLang();
  const user = await getCurrentUser();
  const [courses, learners, lessons, certificates] = await Promise.all([
    count("SELECT COUNT(*) AS n FROM courses WHERE status = 'published'"),
    count("SELECT COUNT(*) AS n FROM users WHERE role = 'student'"),
    count("SELECT COUNT(*) AS n FROM lessons"),
    count("SELECT COUNT(*) AS n FROM certificates WHERE revoked = 0")
  ]);
  const featured = await q<{ id: string; slug: string; title: string; subtitle: string | null; level: string; lesson_count: number; instructor_name: string | null; category_name: string | null; cover_url: string | null }>(
    `SELECT c.id, c.slug, c.title, c.subtitle, c.level, c.cover_url,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
       u.name AS instructor_name, cat.name AS category_name
     FROM courses c LEFT JOIN users u ON u.id = c.instructor_id LEFT JOIN categories cat ON cat.id = c.category_id
     WHERE c.status = 'published' ORDER BY c.published_at DESC LIMIT 3`
  );

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-lg font-black tracking-tight">EDUVERSE</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 sm:flex">
            <Link href="/courses" className="hover:text-ink">{t(lang, "Courses", "الكورسات")}</Link>
            <Link href="/verify" className="hover:text-ink">{t(lang, "Verify a certificate", "تحقق من شهادة")}</Link>
            <Link href="/#how" className="hover:text-ink">{t(lang, "How it works", "بيشتغل إزاي")}</Link>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <LangToggle lang={lang} />
                <Link href={homeFor(user.role)} className="btn-primary btn-sm">{t(lang, "Open dashboard", "افتح لوحة التحكم")}</Link>
              </>
            ) : (
              <>
                <LangToggle lang={lang} />
                <Link href="/login" className="btn-ghost btn-sm">{t(lang, "Log in", "دخول")}</Link>
                <Link href="/register" className="btn-primary btn-sm">{t(lang, "Get started", "ابدأ")}</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-ink text-white">
        <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-28">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> {t(lang, "Open source · no paid subscriptions to run", "مفتوح المصدر · من غير اشتراكات مدفوعة عشان يشتغل")}
            </span>
            <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              {t(lang, "Learn anything.", "اتعلم أي حاجة.")}<br />
              <span className="bg-gradient-to-r from-brand-300 via-white to-emerald-300 bg-clip-text text-transparent">{t(lang, "With a tutor that knows your course.", "مع مدرّس عارف كورسك.")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
              {t(lang, "EDUVERSE is a complete learning platform for students, instructors and institutions. Real courses, real assessments, verifiable certificates, and a study assistant that answers from your course material. This hosted demo uses a free shared service.", "إديوفيرس منصة تعليم كاملة للطلبة والمدرّسين والمؤسسات: كورسات حقيقية وتقييمات وشهادات بتتحقق، ومساعد دراسي بيجاوب من مادة الكورس. النسخة المستضافة دي بتستخدم خدمة مجانية مشتركة.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/courses" className="btn-primary">{t(lang, "Browse courses", "اتفرج على الكورسات")} <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/register?role=instructor" className="btn border border-white/20 bg-white/5 text-white hover:bg-white/10">{t(lang, "Teach on EDUVERSE", "درّس على إديوفيرس")}</Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {[{ label: t(lang, "Courses", "كورسات"), value: courses }, { label: t(lang, "Learners", "طالب"), value: learners }, { label: t(lang, "Certificates", "شهادة"), value: certificates }].map((s) => (
                <div key={s.label}>
                  <dd className="text-2xl font-bold">{s.value}</dd>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative animate-fade-up">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur">
              <div className="rounded-2xl bg-white p-5 text-ink">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Continue learning", "كمّل تعلّم")}</p>
                    <p className="mt-1 text-lg font-bold">{t(lang, "Foundations of Machine Learning", "أساسيات تعلّم الآلة")}</p>
                  </div>
                  <div className="grid h-14 w-14 place-items-center rounded-full border-4 border-brand-500 text-sm font-bold">64%</div>
                </div>
                <div className="mt-4 h-2 rounded-full bg-slate-100"><div className="h-2 w-[64%] rounded-full bg-brand-500" /></div>
                <div className="mt-5 space-y-3">
                  <div className="flex gap-3 rounded-xl bg-slate-50 p-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700"><Sparkles className="h-4 w-4" /></span>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">{t(lang, "Study assistant · grounded in lesson 3", "المساعد الدراسي · من الدرس الثالث")}</p>
                      <p className="mt-1 text-sm text-slate-700">{t(lang, "Overfitting is when training score stays high while validation score drops. The gap is your diagnostic.", "الـ overfitting لما درجة التدريب تفضل عالية ودرجة التحقق تنزل. الفرق بينهم هو اللي بيقولك المشكلة.")}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> {t(lang, "Quiz passed · 85%", "الكويز نجح · 85%")}</div>
                    <span className="text-xs text-emerald-700">{t(lang, "Certificate unlocked", "الشهادة اتفتحت")}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-6 -right-4 hidden rounded-2xl border border-white/10 bg-ink/90 p-4 text-xs text-slate-300 shadow-xl sm:block">
              <p className="font-semibold text-white">{t(lang, "Free to run", "بيشتغل مجانًا")}</p>
              <p className="mt-1">Ollama · SQLite or PostgreSQL</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "Courses built for real outcomes", "كورسات بتوصلك لنتيجة حقيقية")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t(lang, "Every course has lessons, assessments and a verifiable certificate.", "كل كورس فيه دروس وتقييمات وشهادة بتتحقق.")}</p>
          </div>
          <Link href="/courses" className="btn-ghost btn-sm">{t(lang, "See all courses", "شوف كل الكورسات")}</Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((course) => (
            <CourseCard key={course.id} href={`/courses/${course.slug}`} course={course} lang={lang} />
          ))}
        </div>
      </section>

      <section id="how" className="border-y border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "One platform, four roles", "منصة واحدة وأربع أدوار")}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: <BookOpen className="h-5 w-5" />, title: t(lang, "Students", "الطلبة"), body: t(lang, "Enrol, learn, take timed quizzes, submit projects, track progress and earn certificates.", "سجّل، اتعلم، حل كويزات مؤقتة، سلّم مشاريع، تابع تقدمك، وخد شهادات.") },
              { icon: <Users className="h-5 w-5" />, title: t(lang, "Instructors", "المدرّسون"), body: t(lang, "Build courses with sections and lessons, create question banks, grade work and see analytics.", "ابنِ كورسات بأقسام ودروس، اعمل بنوك أسئلة، صحّح الشغل، وشوف التحليلات.") },
              { icon: <Award className="h-5 w-5" />, title: t(lang, "Institutions", "المؤسسات"), body: t(lang, "Manage instructors and courses under one roof, with institution-level reporting.", "دير المدرّسين والكورسات من مكان واحد، بتقارير على مستوى المؤسسة.") },
              { icon: <ShieldCheck className="h-5 w-5" />, title: t(lang, "Administrators", "الإدارة"), body: t(lang, "Users, plans, payments, reports, audit logs and platform-wide analytics.", "المستخدمين والخطط والمدفوعات والبلاغات وسجل العمليات وتحليلات المنصة.") }
            ].map((f) => (
              <div key={f.title} className="card p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">{f.icon}</span>
                <h3 className="mt-4 text-base font-bold">{f.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-500">{f.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {[
              { icon: <Brain className="h-5 w-5" />, title: "Answers that cite your lessons", body: "Answers are built from the course text and say so when the material does not cover a question. No invented facts, no paid API." },
              { icon: <CheckCircle2 className="h-5 w-5" />, title: "Assessments with integrity", body: "Timed exams, randomised banks, automatic objective grading and manual review for written answers." },
              { icon: <LineChart className="h-5 w-5" />, title: "Analytics from real data", body: "Completion, scores and revenue are computed from actual records, never seeded placeholders." }
            ].map((f) => (
              <div key={f.title} className="card p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">{f.icon}</span>
                <h3 className="mt-4 text-base font-bold">{f.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-500">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "Free to run, honest about limits", "مجاني في التشغيل وصريح في حدوده")}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              EDUVERSE is built on free and open-source software. The database is SQLite by default and PostgreSQL when you need it. Self-host it and the study assistant talks to a model you run locally with Ollama, so there is no API bill and no key to leak. The hosted demo uses a free shared service.
            </p>
            <ul className="mt-5 space-y-3 text-sm text-slate-700">
              {["No Firebase, no paid APIs, no card required.", "Self-hosted authentication with bcrypt and server-side sessions.", "Every external dependency documented in FREE_SERVICES.md.", "Your data stays in your database."].map((item) => (
                <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}</li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(lang, "Course sample", "نموذج من الكورس")}</p>
            <h3 className="mt-2 text-lg font-bold">{t(lang, "What learners see", "اللي الطالب بيشوفه")}</h3>
            <div className="mt-4 space-y-3 text-sm">
              {[
                ["Lesson", "Data leakage: the silent failure", "12 min"],
                ["Quiz", "ML foundations check", "70% to pass"],
                ["Assignment", "Evaluate a baseline classifier", "100 points"],
                ["Certificate", "Verifiable with a public code", "PDF + page"]
              ].map(([kind, title, meta]) => (
                <div key={title} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">{kind}</p>
                    <p className="font-medium text-ink">{title}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{meta}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" /> <span className="font-semibold text-ink">EDUVERSE</span> · self-hosted learning management
          </div>
          <div className="flex gap-5">
            <Link href="/courses" className="hover:text-ink">{t(lang, "Courses", "الكورسات")}</Link>
            <Link href="/verify" className="hover:text-ink">{t(lang, "Verify certificate", "تحقق من شهادة")}</Link>
            <Link href="/login" className="hover:text-ink">Log in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
