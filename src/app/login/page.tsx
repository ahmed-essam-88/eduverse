import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { AuthShell } from "@/components/AuthShell";
import { loginAction } from "@/app/actions";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const params = await searchParams;  const lang = await getLang();

  return (
    <AuthShell
      title={t(lang, "Welcome back", "أهلاً بيك تاني")}
      subtitle={t(lang, "Log in to continue learning.", "ادخل وكمّل تعلّمك.")}
      footer={<p>{t(lang, "New to EDUVERSE?", "أول مرة على إديوفيرس؟")} <Link href="/register" className="font-semibold text-brand-600 hover:underline">{t(lang, "Create an account", "اعمل حساب")}</Link></p>}
    >
      {params.reset ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "Password updated. Log in with your new password.", "كلمة السر اتحدثت. ادخل بكلمة السر الجديدة.")}</p> : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={loginAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">{t(lang, "Email", "الإيميل")}</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@example.com" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">{t(lang, "Password", "كلمة السر")}</label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-brand-600 hover:underline">{t(lang, "Forgot password?", "نسيت كلمة السر؟")}</Link>
          </div>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" placeholder="••••••••" />
        </div>
        <button className="btn-primary w-full">{t(lang, "Log in", "دخول")}</button>
      </form>
      <p className="mt-6 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
        {t(lang, "Demo accounts created by the seed script are listed in the README. Change every seeded password before using this in production.", "حسابات الديمو اللي أنشأها سكربت البداية موجودة في README. غيّر كل كلمة سر افتراضية قبل الاستخدام الحقيقي.")}
      </p>
    </AuthShell>
  );
}
