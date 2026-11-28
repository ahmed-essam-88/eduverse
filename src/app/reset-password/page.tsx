import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { resetPasswordAction } from "@/app/actions";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const params = await searchParams;
  const token = params.token || "";
  return (
    <AuthShell title="Choose a new password" subtitle="Your other sessions will be signed out." footer={<p><Link href="/login" className="font-semibold text-brand-600 hover:underline">Back to log in</Link></p>}>
      {!token ? <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">This page needs a reset token. Open the link from your reset request.</p> : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={resetPasswordAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" placeholder="At least 8 characters" autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full" disabled={!token}>Update password</button>
      </form>
    </AuthShell>
  );
}
