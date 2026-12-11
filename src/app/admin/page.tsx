import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Award, BookOpen, CreditCard, GraduationCap, Sparkles, Users } from "lucide-react";
import { q, count } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { DonutChart, EnrollmentsChart } from "@/components/Charts";
import { formatDateTime, money, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin overview" };

export default async function AdminOverview() {
  const lang = await getLang();
  await requireUser();
  const [users, students, instructors, published, drafts, enrollments, certificates] = await Promise.all([
    count("SELECT COUNT(*) AS n FROM users"),
    count("SELECT COUNT(*) AS n FROM users WHERE role = 'student'"),
    count("SELECT COUNT(*) AS n FROM users WHERE role = 'instructor'"),
    count("SELECT COUNT(*) AS n FROM courses WHERE status = 'published'"),
    count("SELECT COUNT(*) AS n FROM courses WHERE status = 'draft'"),
    count("SELECT COUNT(*) AS n FROM enrollments"),
    count("SELECT COUNT(*) AS n FROM certificates WHERE revoked = 0")
  ]);
  const revenue = await q<{ total: number | null; verified: number }>(
    "SELECT COALESCE(SUM(amount_cents),0) AS total, COUNT(*) AS verified FROM payments WHERE status = 'verified'"
  );
  const pendingPayments = await count("SELECT COUNT(*) AS n FROM payments WHERE status = 'pending'");
  const openReports = await count("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'");
  const aiToday = await q<{ total: number | null }>("SELECT COALESCE(SUM(count),0) AS total FROM ai_usage WHERE day = ?", [new Date().toISOString().slice(0, 10)]);

  const trend = await q<{ day: string; count: number }>(
    `SELECT substr(enrolled_at, 1, 10) AS day, COUNT(*) AS count FROM enrollments
     WHERE enrolled_at >= ? GROUP BY substr(enrolled_at, 1, 10) ORDER BY day`,
    [new Date(Date.now() - 13 * 86400_000).toISOString()]
  );
  const roleSplit = await q<{ role: string; n: number }>("SELECT role, COUNT(*) AS n FROM users GROUP BY role");
  const recentAudit = await q<{ id: string; action: string; created_at: string; actor: string | null; entity: string | null }>(
    `SELECT a.id, a.action, a.created_at, u.name AS actor, a.entity FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 8`
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Platform overview", "نظرة عامة على المنصة")} subtitle={t(lang, "Every figure is computed from live records.", "كل رقم محسوب من السجلات الحقيقية.")} action={<Link href="/admin/settings" className="btn-ghost btn-sm">{t(lang, "Settings", "الإعدادات")}</Link>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t(lang, "Users", "المستخدمين")} value={users} icon={<Users className="h-4 w-4" />} hint={t(lang, `${students} students · ${instructors} instructors`, `${students} طالب · ${instructors} مدرّب`)} />
        <Stat label={t(lang, "Courses", "الكورسات")} value={published} icon={<BookOpen className="h-4 w-4" />} hint={t(lang, `${drafts} drafts`, `${drafts} مسودة`)} />
        <Stat label={t(lang, "Enrolments", "التسجيلات")} value={enrollments} icon={<GraduationCap className="h-4 w-4" />} />
        <Stat label={t(lang, "Verified revenue", "الإيراد المؤكد")} value={Number(revenue[0]?.total ?? 0) === 0 ? t(lang, "Free", "مجاني") : money(Number(revenue[0]?.total ?? 0))} icon={<CreditCard className="h-4 w-4" />} hint={t(lang, `${revenue[0]?.verified ?? 0} payments`, `${revenue[0]?.verified ?? 0} دفعة`)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t(lang, "Certificates issued", "شهادات صادرة")} value={certificates} icon={<Award className="h-4 w-4" />} />
        <Stat label={t(lang, "Payments to verify", "مدفوعات محتاجة مراجعة")} value={pendingPayments} icon={<CreditCard className="h-4 w-4" />} />
        <Stat label={t(lang, "Open reports", "بلاغات مفتوحة")} value={openReports} icon={<Badge tone="amber">!</Badge>} />
        <Stat label={t(lang, "AI messages today", "رسائل المساعد النهاردة")} value={Number(aiToday[0]?.total ?? 0)} icon={<Sparkles className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">{t(lang, "Enrolments, last 14 days", "التسجيلات، آخر 14 يوم")}</h2>
            <span className="text-xs text-slate-500">{enrollments} total</span>
          </div>
          <div className="mt-4"><EnrollmentsChart data={trend.map((t) => ({ day: t.day.slice(5), count: Number(t.count) }))} /></div>
        </Card>
        <Card className="p-5">
          <h2 className="text-base font-bold">{t(lang, "Users by role", "المستخدمين حسب الدور")}</h2>
          <DonutChart data={roleSplit.map((r) => ({ name: r.role.replace("_", " "), value: Number(r.n) }))} />
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-base font-bold">{t(lang, "Recent activity", "آخر النشاط")}</h2>
          <Link href="/admin/audit" className="text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Full audit log", "سجل العمليات الكامل")}</Link>
        </div>
        <ul className="divide-y divide-slate-100">
          {recentAudit.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div>
                <p className="font-medium text-ink">{row.action.replace(/[._]/g, " ")}</p>
                <p className="text-xs text-slate-500">{row.actor ?? "system"}{row.entity ? ` · ${row.entity}` : ""}</p>
              </div>
              <span className="shrink-0 text-[11px] text-slate-400">{relativeTime(row.created_at)}</span>
            </li>
          ))}
          {!recentAudit.length ? <li className="p-5 text-sm text-slate-500">{t(lang, "No activity recorded yet.", "مفيش نشاط متسجل لسه.")}</li> : null}
        </ul>
      </Card>
      <p className="text-xs text-slate-400">Last updated {formatDateTime(new Date().toISOString())}</p>
    </div>
  );
}
