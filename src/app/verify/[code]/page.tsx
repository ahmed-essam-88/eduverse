import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, CheckCircle2, GraduationCap, ShieldX } from "lucide-react";
import { q1 } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

type CertRow = {
  code: string; issued_at: string; final_score: number; revoked: number;
  student_name: string; course_title: string; instructor_name: string | null;
};

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const lang = await getLang();
  const { code } = await params;
  const cert = await q1<CertRow>(
    `SELECT c.code, c.issued_at, c.final_score, c.revoked, u.name AS student_name, co.title AS course_title, i.name AS instructor_name
     FROM certificates c
     JOIN users u ON u.id = c.user_id
     JOIN courses co ON co.id = c.course_id
     LEFT JOIN users i ON i.id = co.instructor_id
     WHERE UPPER(c.code) = ?`,
    [decodeURIComponent(code).toUpperCase()]
  );
  if (!cert) notFound();

  const valid = cert.revoked === 0;
  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-lg font-black tracking-tight">EDUVERSE</span>
          </Link>
          <Link href="/verify" className="btn-ghost btn-sm">{t(lang, "Check another", "تحقق من شهادة تانية")}</Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className={`mb-5 flex items-center gap-2 rounded-xl border p-3 text-sm ${valid ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}>
          {valid ? <CheckCircle2 className="h-4 w-4" /> : <ShieldX className="h-4 w-4" />}
          {valid ? "This certificate is valid and was issued by EDUVERSE." : "This certificate has been revoked and is no longer valid."}
        </div>

        <div className="card overflow-hidden">
          <div className="bg-ink px-8 py-6 text-white">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold tracking-widest"><Award className="h-4 w-4" /> EDUVERSE</span>
              <span className="text-xs text-slate-400">{t(lang, "Certificate of completion", "شهادة إتمام")}</span>
            </div>
          </div>
          <div className="px-8 py-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">{t(lang, "This certifies that", "بتشهد إن")}</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">{cert.student_name}</h1>
            <p className="mt-6 text-sm text-slate-500">{t(lang, "has successfully completed", "أتم بنجاح")}</p>
            <p className="mt-2 text-xl font-bold text-ink">{cert.course_title}</p>
            <p className="mt-4 text-sm text-slate-500">Final assessment score: {cert.final_score}%</p>

            <div className="mt-10 grid gap-4 border-t border-slate-200 pt-6 text-left sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(lang, "Issued", "تاريخ الإصدار")}</p>
                <p className="mt-1 text-sm font-medium">{formatDate(cert.issued_at, { day: "numeric", month: "long", year: "numeric" })}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(lang, "Instructor", "المدرّب")}</p>
                <p className="mt-1 text-sm font-medium">{cert.instructor_name ?? "EDUVERSE"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(lang, "Verification code", "كود التحقق")}</p>
                <p className="mt-1 font-mono text-sm font-semibold">{cert.code}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="no-print mt-5 flex flex-wrap gap-2">
          <a href={`/api/certificates/${encodeURIComponent(cert.code)}/pdf`} className="btn-primary">{t(lang, "Download PDF", "نزّل PDF")}</a>
          <PrintButton label={t(lang, "Print this page", "اطبع الصفحة دي")} />
          <Link href={`/verify/${cert.code}`} className="btn-ghost">{t(lang, "Permanent link", "رابط دائم")}</Link>
        </div>
        <p className="no-print mt-4 text-xs text-slate-500">
          {t(lang, "The PDF is generated on demand from the database record. The printable page renders your name exactly as registered, including non-Latin scripts.", "الـ PDF بيتولّد وقت الطلب من سجل قاعدة البيانات. صفحة الطباعة بتعرض اسمك زي ما هو مسجل بالظبط، بما في ذلك الحروف غير اللاتينية.")}
        </p>
      </main>
    </div>
  );
}
