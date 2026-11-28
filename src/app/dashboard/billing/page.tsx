import { redirect } from "next/navigation";
import { CheckCircle2, CreditCard, Sparkles } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { requireUser, homeFor } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { submitPaymentAction } from "@/app/actions";
import { UploadField } from "@/components/UploadField";
import { formatDate, money, parseJson } from "@/lib/utils";
import { setting } from "@/lib/activity";
import { usageToday } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plan & billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  if (user.role !== "student" && user.role !== "instructor") redirect(homeFor(user.role));

  const plan = user.plan_id ? await q1<{ id: string; name: string; price_cents: number; currency: string; features: string; ai_quota: number }>("SELECT id, name, price_cents, currency, features, ai_quota FROM plans WHERE id = ?", [user.plan_id]) : null;
  const plans = await q<{ id: string; name: string; price_cents: number; currency: string; features: string; ai_quota: number }>("SELECT id, name, price_cents, currency, features, ai_quota FROM plans WHERE active = 1 ORDER BY price_cents");
  const payments = await q<{ id: string; amount_cents: number; currency: string; status: string; method: string; reference: string | null; invoice_no: string | null; created_at: string }>(
    "SELECT id, amount_cents, currency, status, method, reference, invoice_no, created_at FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 10",
    [user.id]
  );
  const usage = await usageToday(user.id);
  const instructions = await setting("payments.instructions", "Contact the platform administrator for payment instructions.");
  const bankName = await setting("payments.bank_name");
  const accountName = await setting("payments.account_name");
  const accountNumber = await setting("payments.account_number");

  return (
    <div className="space-y-6">
      <PageHeader title="Plan & billing" subtitle="Transparent plans, manual verification, and no card data stored anywhere." />

      {params.submitted ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Payment submitted. An administrator will verify the reference and activate your plan.</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current plan</p>
          <p className="mt-2 text-2xl font-bold">{plan?.name ?? "Free"}</p>
          <p className="mt-1 text-sm text-slate-500">{plan ? money(plan.price_cents, plan.currency) + " / month" : "Free forever"}</p>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <p className="flex items-center gap-1.5 font-semibold"><Sparkles className="h-3.5 w-3.5 text-brand-500" /> AI messages today</p>
            <p className="mt-1">{usage} used · {plan?.ai_quota ?? 25} per day</p>
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment instructions (set by the platform owner)</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{instructions}</p>
          {bankName || accountNumber ? (
            <div className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-3">
              <div><p className="font-semibold text-slate-500">Bank</p><p>{bankName || "—"}</p></div>
              <div><p className="font-semibold text-slate-500">Account name</p><p>{accountName || "—"}</p></div>
              <div><p className="font-semibold text-slate-500">Account number</p><p>{accountNumber || "—"}</p></div>
            </div>
          ) : null}
          <p className="mt-3 text-xs text-slate-500">Online card payments are not enabled on this deployment. No card numbers or CVV are ever stored. When a gateway is connected, its fees are the only processing cost.</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((p) => {
          const features = parseJson<string[]>(p.features, []);
          const current = plan?.id === p.id;
          return (
            <Card key={p.id} className={`p-5 ${current ? "ring-2 ring-brand-400" : ""}`}>
              <div className="flex items-center justify-between">
                <p className="text-base font-bold">{p.name}</p>
                {current ? <Badge tone="brand">Current</Badge> : null}
              </div>
              <p className="mt-2 text-2xl font-bold">{money(p.price_cents, p.currency)}<span className="text-sm font-normal text-slate-500">{p.price_cents ? " / month" : ""}</span></p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {f}</li>)}
              </ul>
              {!current && p.price_cents > 0 ? (
                <details className="mt-4">
                  <summary className="btn-ghost btn-sm cursor-pointer list-none">Pay by transfer</summary>
                  <form action={submitPaymentAction} className="mt-3 space-y-3">
                    <input type="hidden" name="planId" value={p.id} />
                    <div>
                      <label className="label">Transfer reference</label>
                      <input name="reference" required className="input" placeholder="Reference from your bank transfer" />
                    </div>
                    <UploadField name="receiptUrl" label="Receipt (optional)" accept="image/*,application/pdf" />
                    <button className="btn-primary w-full">Submit for verification</button>
                  </form>
                </details>
              ) : null}
            </Card>
          );
        })}
      </div>

      <Card>
        <div className="border-b border-slate-100 p-5"><h2 className="flex items-center gap-2 text-base font-bold"><CreditCard className="h-4 w-4" /> Payment history</h2></div>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th><th>Invoice</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.created_at)}</td>
                  <td>{money(p.amount_cents, p.currency)}</td>
                  <td className="capitalize">{p.method.replace("_", " ")}</td>
                  <td className="font-mono text-xs">{p.reference ?? "—"}</td>
                  <td><Badge tone={p.status === "verified" ? "green" : p.status === "rejected" ? "red" : "amber"}>{p.status}</Badge></td>
                  <td className="font-mono text-xs">{p.invoice_no ?? "—"}</td>
                </tr>
              ))}
              {!payments.length ? <tr><td colSpan={6} className="text-center text-slate-500">No payments yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
