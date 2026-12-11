import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { AuthShell } from "@/components/AuthShell";
import { registerAction } from "@/app/actions";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string; role?: string }> }) {
  const params = await searchParams;  const lang = await getLang();

  const role = params.role === "instructor" ? "instructor" : "student";
  return (
    <AuthShell
      title={t(lang, "Create your account", "اعمل حسابك")}
      subtitle={t(lang, "Free to join. Learn or teach.", "التسجيل مجاني. اتعلم أو درّس.")}
      footer={<p>{t(lang, "Already have an account?", "عندك حساب؟")} <Link href="/login" className="font-semibold text-brand-600 hover:underline">{t(lang, "Log in", "ادخل")}</Link></p>}
    >
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={registerAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">{t(lang, "Full name", "الاسم بالكامل")}</label>
          <input id="name" name="name" required minLength={2} className="input" placeholder={t(lang, "Your name", "اسمك")} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">{t(lang, "Email", "الإيميل")}</label>
          <input id="email" name="email" type="email" required className="input" placeholder="you@example.com" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t(lang, "Password", "كلمة السر")}</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" placeholder={t(lang, "At least 8 characters", "8 حروف على الأقل")} autoComplete="new-password" />
        </div>
        <div>
          <span className="label">{t(lang, "I am joining as", "بسجّل كـ")}</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="radio" name="role" value="student" defaultChecked={role === "student"} className="accent-brand-500" /> {t(lang, "Student", "طالب")}
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="radio" name="role" value="instructor" defaultChecked={role === "instructor"} className="accent-brand-500" /> {t(lang, "Instructor", "مدرّس")}
            </label>
          </div>
        </div>
        <button className="btn-primary w-full">{t(lang, "Create account", "اعمل الحساب")}</button>
      </form>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        {t(lang, "By creating an account you agree to use the platform responsibly. Email verification is optional and can be enforced by the administrator.", "بإنشاء حسابك إنت موافق تستخدم المنصة بمسؤولية. تأكيد الإيميل اختياري، والإدارة تقدر تخليه إجباري.")}
      </p>
    </AuthShell>
  );
}
