import { redirect } from "next/navigation";
import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { KeyRound, UserRound } from "lucide-react";
import { requireUser, homeFor } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { changePasswordAction, updateProfileAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams;
  const lang = await getLang();
  const user = await requireUser();
  if (user.role === "super_admin" || user.role === "institution_admin") redirect(homeFor(user.role));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t(lang, "Account settings", "إعدادات الحساب")} subtitle={t(lang, "Your profile and security.", "بياناتك وأمان حسابك.")} />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "Saved.", "اتحفظ.")}</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><UserRound className="h-4 w-4" /> {t(lang, "Profile", "الملف الشخصي")}</h2>
        <form action={updateProfileAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">{t(lang, "Full name", "الاسم بالكامل")}</label>
              <input id="name" name="name" defaultValue={user.name} required className="input" />
            </div>
            <div>
              <label className="label">{t(lang, "Email", "الإيميل")}</label>
              <input value={user.email} disabled className="input bg-slate-50" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="headline">{t(lang, "Headline", "العنوان المختصر")}</label>
            <input id="headline" name="headline" defaultValue={user.headline ?? ""} className="input" placeholder={t(lang, "Computer science student", "طالب علوم حاسب")} />
          </div>
          <div>
            <label className="label" htmlFor="bio">{t(lang, "About you", "عنك")}</label>
            <textarea id="bio" name="bio" defaultValue={user.bio ?? ""} className="input min-h-[100px]" placeholder={t(lang, "A short bio", "نبذة قصيرة")} />
          </div>
          <button className="btn-primary">{t(lang, "Save profile", "احفظ البيانات")}</button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><KeyRound className="h-4 w-4" /> {t(lang, "Password", "كلمة السر")}</h2>
        <p className="mt-1 text-xs text-slate-500">{t(lang, "Changing your password signs out every other session.", "تغيير كلمة السر بيخرج كل الجلسات التانية.")}</p>
        <form action={changePasswordAction} className="mt-4 space-y-4">
          <div>
            <label className="label" htmlFor="current">{t(lang, "Current password", "كلمة السر الحالية")}</label>
            <input id="current" name="current" type="password" required className="input" autoComplete="current-password" />
          </div>
          <div>
            <label className="label" htmlFor="password">{t(lang, "New password", "كلمة السر الجديدة")}</label>
            <input id="password" name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
          </div>
          <button className="btn-dark">{t(lang, "Update password", "حدّث كلمة السر")}</button>
        </form>
      </Card>
    </div>
  );
}
