import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { requestPasswordResetAction } from "@/app/actions";

export const metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Reset your password"
      subtitle="We will generate a one-time reset link."
      footer={<p>Remembered it? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Back to log in</Link></p>}
    >
      {params.sent ? (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          If that email exists, a reset link has been generated. With no email provider configured, the link is written to the server log.
        </p>
      ) : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={requestPasswordResetAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" placeholder="you@example.com" />
        </div>
        <button className="btn-primary w-full">Send reset link</button>
      </form>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        No paid email service is required. Connect a mailer through the SMTP variables to send these automatically; otherwise the administrator can read the link from the server log.
      </p>
    </AuthShell>
  );
}
