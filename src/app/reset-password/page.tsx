import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { resetPasswordAction } from "@/app/actions";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const token = params.token || "";
  return (
    <AuthShell title={t(lang, "Choose a new password", "اختار كلمة سر جديدة")} subtitle={t(lang, "Your other sessions will be signed out.", "الجلسات التانية بتاعتك هتتخرج.")} footer={<p><Link href="/login" className="font-semibold text-brand-600 hover:underline">{t(lang, "Back to log in", "رجوع لتسجيل الدخول")}</Link></p>}>
      {!token ? <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{t(lang, "This page needs a reset token. Open the link from your reset request.", "الصفحة دي محتاجة كود إعادة تعيين. افتح الرابط اللي في طلب الإعادة.")}</p> : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={resetPasswordAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <div>
          <label className="label" htmlFor="password">{t(lang, "New password", "كلمة السر الجديدة")}</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" placeholder={t(lang, "At least 8 characters", "8 حروف على الأقل")} autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full" disabled={!token}>{t(lang, "Update password", "حدّث كلمة السر")}</button>
      </form>
    </AuthShell>
  );
}
