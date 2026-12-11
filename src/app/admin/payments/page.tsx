import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { savePlanAction, verifyPaymentAction } from "@/app/actions";
import { formatDate, money, parseJson } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payments & plans" };

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  await requireUser();
  const plans = await q<{ id: string; name: string; slug: string; price_cents: number; currency: string; features: string; ai_quota: number; active: number; subscribers: number }>(
    `SELECT p.id, p.name, p.slug, p.price_cents, p.currency, p.features, p.ai_quota, p.active,
       (SELECT COUNT(*) FROM users u WHERE u.plan_id = p.id) AS subscribers FROM plans p ORDER BY p.price_cents`
  );
  const payments = await q<{ id: string; user: string; email: string; plan: string | null; amount_cents: number; currency: string; method: string; reference: string | null; status: string; receipt_url: string | null; created_at: string; invoice_no: string | null }>(
    `SELECT p.id, u.name AS user, u.email, pl.name AS plan, p.amount_cents, p.currency, p.method, p.reference, p.status, p.receipt_url, p.created_at, p.invoice_no
     FROM payments p JOIN users u ON u.id = p.user_id LEFT JOIN plans pl ON pl.id = p.plan_id ORDER BY p.created_at DESC LIMIT 100`
  );
  const revenue = await q<{ status: string; total: number }>("SELECT status, COALESCE(SUM(amount_cents),0) AS total FROM payments GROUP BY status");

  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Payments & plans", "المدفوعات والخطط")} subtitle={t(lang, "Revenue is recorded against the owner's configured account. No card data is stored.", "الإيراد بيتسجل على حساب المالك المضبوط في الإعدادات. مفيش أي بيانات كروت بتتخزن.")} />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "Saved.", "اتحفظ.")}</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {revenue.map((r) => (
          <Card key={r.status} className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{r.status}</p>
            <p className="mt-2 text-2xl font-bold">{money(Number(r.total))}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="border-b border-slate-100 p-5"><h2 className="text-base font-bold">{t(lang, "Payments to review", "مدفوعات للمراجعة")}</h2></div>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>{t(lang, "User", "المستخدم")}</th><th>{t(lang, "Plan", "الخطة")}</th><th>{t(lang, "Amount", "المبلغ")}</th><th>{t(lang, "Reference", "المرجع")}</th><th>{t(lang, "Status", "الحالة")}</th><th>{t(lang, "Submitted", "تاريخ الإرسال")}</th><th /></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td><p className="font-medium text-ink">{p.user}</p><p className="text-xs text-slate-500">{p.email}</p></td>
                  <td>{p.plan ?? "—"}</td>
                  <td>{money(p.amount_cents, p.currency)}</td>
                  <td className="font-mono text-xs">{p.reference ?? "—"}{p.receipt_url ? <a href={p.receipt_url} className="ml-2 text-brand-600 hover:underline">{t(lang, "receipt", "الإيصال")}</a> : null}</td>
                  <td><Badge tone={p.status === "verified" ? "green" : p.status === "rejected" ? "red" : "amber"}>{p.status}</Badge></td>
                  <td>{formatDate(p.created_at)}</td>
                  <td className="text-right">
                    {p.status === "pending" ? (
                      <div className="flex justify-end gap-1">
                        <form action={verifyPaymentAction}><input type="hidden" name="paymentId" value={p.id} /><input type="hidden" name="decision" value="verify" /><button className="btn-primary btn-sm">{t(lang, "Verify", "تأكيد")}</button></form>
                        <form action={verifyPaymentAction}><input type="hidden" name="paymentId" value={p.id} /><input type="hidden" name="decision" value="reject" /><input type="hidden" name="notes" value="Reference could not be matched" /><button className="btn-danger btn-sm">{t(lang, "Reject", "رفض")}</button></form>
                      </div>
                    ) : <span className="text-xs text-slate-400">{p.invoice_no ?? "—"}</span>}
                  </td>
                </tr>
              ))}
              {!payments.length ? <tr><td colSpan={7} className="text-center text-slate-500">{t(lang, "No payments yet.", "مفيش مدفوعات لسه.")}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-bold">{t(lang, "Plans", "الخطط")}</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <form key={plan.id} action={savePlanAction} className="rounded-xl border border-slate-200 p-4">
              <input type="hidden" name="planId" value={plan.id} />
              <div className="flex items-center justify-between"><p className="text-sm font-bold">{plan.name}</p><Badge tone={plan.active ? "green" : "slate"}>{plan.active ? "active" : "hidden"}</Badge></div>
              <div className="mt-3 space-y-2">
                <input name="name" defaultValue={plan.name} className="input" />
                <input name="priceCents" type="number" min={0} defaultValue={plan.price_cents} className="input" />
                <input name="aiQuota" type="number" min={0} defaultValue={plan.ai_quota} className="input" />
                <textarea name="features" defaultValue={parseJson<string[]>(plan.features, []).join("\n")} className="input min-h-[80px]" />
                <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name={t(lang, "active", "مفعّل")} defaultChecked={Boolean(plan.active)} /> {t(lang, "Active", "مفعّل")}</label>
                <p className="text-[11px] text-slate-400">{plan.subscribers} subscribers</p>
                <button className="btn-ghost btn-sm w-full">{t(lang, "Save plan", "احفظ الخطة")}</button>
              </div>
            </form>
          ))}
          <form action={savePlanAction} className="rounded-xl border border-dashed border-slate-300 p-4">
            <p className="text-sm font-bold">{t(lang, "New plan", "خطة جديدة")}</p>
            <div className="mt-3 space-y-2">
              <input name="name" required placeholder={t(lang, "Plan name", "اسم الخطة")} className="input" />
              <input name="priceCents" type="number" min={0} placeholder={t(lang, "Price in cents", "السعر بالقروش")} className="input" />
              <input name="aiQuota" type="number" min={0} placeholder={t(lang, "AI messages per day", "رسائل المساعد في اليوم")} className="input" />
              <textarea name="features" placeholder={t(lang, "One feature per line", "ميزة في كل سطر")} className="input min-h-[80px]" />
              <button className="btn-primary btn-sm w-full">{t(lang, "Create plan", "إنشاء خطة")}</button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
