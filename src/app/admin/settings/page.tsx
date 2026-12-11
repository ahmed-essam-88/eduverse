import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { CheckCircle2, Cpu, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { createCategoryAction, deleteCategoryAction, saveSettingsAction } from "@/app/actions";
import { setting } from "@/lib/activity";
import { getAiStatus } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Platform settings" };

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const admin = await requireUser();
  const [siteName, tagline, instructions, bankName, accountName, accountNumber, baseUrl] = await Promise.all([
    setting("site.name", "EDUVERSE"),
    setting("site.tagline", ""),
    setting("payments.instructions", ""),
    setting("payments.bank_name", ""),
    setting("payments.account_name", ""),
    setting("payments.account_number", ""),
    setting("certificates.base_url", process.env.APP_URL || "http://localhost:3000")
  ]);
  const categories = await q<{ id: string; name: string; slug: string; courses: number }>(
    `SELECT c.id, c.name, c.slug, (SELECT COUNT(*) FROM courses co WHERE co.category_id = c.id) AS courses FROM categories c ORDER BY c.name`
  );
  const ai = await getAiStatus();
  const readOnly = admin.role !== "super_admin";

  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Platform settings", "إعدادات المنصة")} subtitle={t(lang, "Owner-controlled configuration. Only the super administrator can change these values.", "إعدادات بيتحكم فيها المالك. المدير العام بس هو اللي يغيّرها.")} />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "Settings saved.", "الإعدادات اتحفظت.")}</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      {readOnly ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{t(lang, "You are an institution administrator: these settings are read-only for you.", "إنت مدير مؤسسة: الإعدادات دي للقراءة بس بالنسبالك.")}</p> : null}

      <Card className="p-6">
        <h2 className="text-base font-bold">{t(lang, "Site", "الموقع")}</h2>
        <form action={saveSettingsAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">{t(lang, "Site name", "اسم الموقع")}</label><input name="site.name" defaultValue={siteName} disabled={readOnly} className="input" /></div>
            <div><label className="label">{t(lang, "Tagline", "الشعار النصي")}</label><input name="site.tagline" defaultValue={tagline} disabled={readOnly} className="input" /></div>
          </div>
          <div><label className="label">{t(lang, "Certificate verification base URL", "رابط التحقق من الشهادات")}</label><input name="certificates.base_url" defaultValue={baseUrl} disabled={readOnly} className="input" /></div>
          <button className="btn-primary" disabled={readOnly}>{t(lang, "Save site settings", "احفظ إعدادات الموقع")}</button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold">{t(lang, "Owner payment configuration", "إعدادات الدفع للمالك")}</h2>
        <p className="mt-1 text-xs text-slate-500">{t(lang, "These details are shown to students who choose a paid plan. All revenue is recorded against this account; the platform never routes money to a third party.", "البيانات دي بتظهر للطلاب اللي بيختاروا خطة مدفوعة. كل الإيراد بيتسجل على الحساب ده، والمنصة مش بتحوّل فلوس لأي طرف تالت.")}</p>
        <form action={saveSettingsAction} className="mt-4 space-y-4">
          <div><label className="label">{t(lang, "Payment instructions", "تعليمات الدفع")}</label><textarea name="payments.instructions" defaultValue={instructions} disabled={readOnly} className="input min-h-[100px]" /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="label">{t(lang, "Bank name", "اسم البنك")}</label><input name="payments.bank_name" defaultValue={bankName} disabled={readOnly} className="input" /></div>
            <div><label className="label">{t(lang, "Account name", "اسم الحساب")}</label><input name="payments.account_name" defaultValue={accountName} disabled={readOnly} className="input" /></div>
            <div><label className="label">{t(lang, "Account number / IBAN", "رقم الحساب / IBAN")}</label><input name="payments.account_number" defaultValue={accountNumber} disabled={readOnly} className="input" /></div>
          </div>
          <button className="btn-primary" disabled={readOnly}>{t(lang, "Save payment settings", "احفظ إعدادات الدفع")}</button>
        </form>
        <div className="mt-4 flex gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          {t(lang, "Never enter card numbers or CVV in these fields. They are stored in plain text in the settings table. Online gateways must be integrated server-side with their own keys.", "متدخلش أرقام كروت أو CVV في الحقول دي. بتتخزن نص عادي في جدول الإعدادات. أي بوابة دفع أونلاين لازم تتضاف من السيرفر بمفاتيحها.")}
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold"><Cpu className="h-4 w-4" /> {t(lang, "AI service", "خدمة المساعد")}</h2>
          <Badge tone={ai.available ? "green" : "amber"}>{ai.available ? "Connected" : "Not running"}</Badge>
        </div>
        <p className="mt-2 text-sm text-slate-600">{t(lang, "EDUVERSE talks to a local Ollama server. No paid API key is used anywhere in the codebase.", "EDUVERSE بيكلم سيرفر Ollama محلي. مفيش أي مفتاح API مدفوع مستخدم في الكود.")}</p>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3"><dt className="font-semibold text-slate-500">{t(lang, "Base URL", "الرابط الأساسي")}</dt><dd className="mt-1 font-mono">{ai.baseUrl}</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="font-semibold text-slate-500">{t(lang, "Model in use", "الموديل المستخدم")}</dt><dd className="mt-1 font-mono">{ai.model ?? "—"}</dd></div>
        </dl>
        {ai.available ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {ai.models.length} model{ai.models.length === 1 ? "" : "s"} available: {ai.models.join(", ")}</p>
        ) : (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            <p className="font-semibold">{t(lang, "The AI assistant is offline.", "المساعد مش متاح دلوقتي.")}</p>
            <p className="mt-1">{t(lang, "Start it with", "شغّله بـ")} <code className="rounded bg-white px-1">ollama serve</code> {t(lang, "and pull a model with", "ونزّل موديل بـ")} <code className="rounded bg-white px-1">ollama pull llama3.2</code>, then set OLLAMA_BASE_URL if it is not on the default port. The app shows an honest error instead of inventing an answer.</p>
            {ai.error ? <p className="mt-1 opacity-70">Last error: {ai.error}</p> : null}
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold">{t(lang, "Course categories", "أقسام الكورسات")}</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span><span className="font-medium text-ink">{c.name}</span> <span className="text-xs text-slate-400">/{c.slug} · {c.courses} courses</span></span>
              <form action={deleteCategoryAction}>
                <input type="hidden" name="categoryId" value={c.id} />
                <button className="text-slate-400 hover:text-red-600" aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
              </form>
            </li>
          ))}
        </ul>
        <form action={createCategoryAction} className="mt-4 flex gap-2">
          <input name="name" required placeholder={t(lang, "New category", "قسم جديد")} className="input" />
          <input name="icon" placeholder={t(lang, "icon key (optional)", "مفتاح الأيقونة (اختياري)")} className="input max-w-[160px]" />
          <button className="btn-ghost btn-sm shrink-0"><Plus className="h-4 w-4" /> {t(lang, "Add", "إضافة")}</button>
        </form>
      </Card>
    </div>
  );
}
