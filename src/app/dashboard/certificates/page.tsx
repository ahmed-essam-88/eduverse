import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { Award, Download } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Certificates" };

export default async function CertificatesPage() {
  const lang = await getLang();
  const user = await requireUser();
  if (user.role !== "student") redirect(homeFor(user.role));
  const rows = await q<{ code: string; issued_at: string; final_score: number; revoked: number; course_title: string; instructor_name: string | null }>(
    `SELECT c.code, c.issued_at, c.final_score, c.revoked, co.title AS course_title, u.name AS instructor_name
     FROM certificates c JOIN courses co ON co.id = c.course_id LEFT JOIN users u ON u.id = co.instructor_id
     WHERE c.user_id = ? ORDER BY c.issued_at DESC`,
    [user.id]
  );
  return (
    <div>
      <PageHeader title={t(lang, "Certificates", "الشهادات")} subtitle={t(lang, "Issued automatically when you complete every lesson and pass every quiz.", "بتطلع لوحدها لما تخلص كل الدروس وتنجح في كل الكويزات.")} />
      {!rows.length ? (
        <EmptyState title={t(lang, "No certificates yet", "مفيش شهادات لسه")} body={t(lang, "Complete a course to earn your first certificate. Each one gets a public verification code.", "خلّص كورس عشان تاخد أول شهادة، ولكل شهادة كود تحقق عام.")} action={<Link href="/dashboard/courses" className="btn-primary btn-sm">{t(lang, "My courses", "كورساتي")}</Link>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {rows.map((row) => (
            <div key={row.code} className="card overflow-hidden">
              <div className="flex items-center justify-between bg-ink px-5 py-4 text-white">
                <span className="flex items-center gap-2 text-xs font-bold tracking-widest"><Award className="h-4 w-4" /> EDUVERSE</span>
                <span className="text-[11px] text-slate-400">{formatDate(row.issued_at)}</span>
              </div>
              <div className="p-5">
                <p className="text-sm font-bold text-ink">{row.course_title}</p>
                <p className="mt-1 text-xs text-slate-500">{t(lang, "Instructor", "المدرّس")}: {row.instructor_name ?? "EDUVERSE"} · {t(lang, "Final score", "الدرجة النهائية")} {row.final_score}%</p>
                <p className="mt-3 font-mono text-sm font-semibold text-brand-700">{row.code}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/verify/${row.code}`} className="btn-ghost btn-sm">{t(lang, "View certificate", "اعرض الشهادة")}</Link>
                  <a href={`/api/certificates/${row.code}/pdf`} className="btn-primary btn-sm"><Download className="h-3.5 w-3.5" /> PDF</a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
