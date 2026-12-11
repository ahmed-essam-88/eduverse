import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GraduationCap, Search } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a certificate" };

export default async function VerifyIndexPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const code = (params.code || "").trim().toUpperCase();
  if (code) redirect(`/verify/${encodeURIComponent(code)}`);
  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-lg font-black tracking-tight">EDUVERSE</span>
          </Link>
          <Link href="/courses" className="btn-ghost btn-sm">{t(lang, "Courses", "الكورسات")}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold tracking-tight">{t(lang, "Verify a certificate", "تحقق من شهادة")}</h1>
        <p className="mt-2 text-sm text-slate-500">{t(lang, "Enter the verification code printed on the certificate. Every certificate is checked against the live database, never a cached copy.", "اكتب كود التحقق المطبوع على الشهادة. كل شهادة بتتراجع على قاعدة البيانات الحية، مش على نسخة محفوظة.")}</p>
        <form action="/verify" className="mt-6 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="code" required placeholder="EDU-ABC-DEF-GHJ" className="input pl-9 uppercase" />
          </div>
          <button className="btn-primary">{t(lang, "Verify", "تأكيد")}</button>
        </form>
      </main>
    </div>
  );
}
