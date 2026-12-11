import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { requestPasswordResetAction } from "@/app/actions";

export const metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  return (
    <AuthShell
      title={t(lang, "Reset your password", "إعادة تعيين كلمة السر")}
      subtitle={t(lang, "We will generate a one-time reset link.", "هنعمل رابط إعادة تعيين لمرة واحدة.")}
      footer={<p>{t(lang, "Remembered it?", "افتكرتها؟")} <Link href="/login" className="font-semibold text-brand-600 hover:underline">{t(lang, "Back to log in", "رجوع لتسجيل الدخول")}</Link></p>}
    >
      {params.sent ? (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {t(lang, "If that email exists, a reset link has been generated. With no email provider configured, the link is written to the server log.", "لو الإيميل ده موجود، اتعمل رابط إعادة تعيين. وبما إنه مفيش مزوّد بريد مضبوط، الرابط بيتكتب في لوج السيرفر.")}
        </p>
      ) : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={requestPasswordResetAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">{t(lang, "Email", "الإيميل")}</label>
          <input id="email" name="email" type="email" required className="input" placeholder="you@example.com" />
        </div>
        <button className="btn-primary w-full">{t(lang, "Send reset link", "ابعت رابط الإعادة")}</button>
      </form>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        {t(lang, "No paid email service is required. Connect a mailer through the SMTP variables to send these automatically; otherwise the administrator can read the link from the server log.", "مش مطلوب خدمة بريد مدفوعة. اربط بريد عبر متغيرات SMTP عشان تتبعت تلقائي، وإلا المدير يقدر يقرأ الرابط من لوج السيرفر.")}
      </p>
    </AuthShell>
  );
}
