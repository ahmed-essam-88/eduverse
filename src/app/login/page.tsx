import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { loginAction } from "@/app/actions";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue learning."
      footer={<p>New to EDUVERSE? <Link href="/register" className="font-semibold text-brand-600 hover:underline">Create an account</Link></p>}
    >
      {params.reset ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Password updated. Log in with your new password.</p> : null}
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={loginAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@example.com" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-brand-600 hover:underline">Forgot password?</Link>
          </div>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" placeholder="••••••••" />
        </div>
        <button className="btn-primary w-full">Log in</button>
      </form>
      <p className="mt-6 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
        Demo accounts created by the seed script are listed in the README. Change every seeded password before using this in production.
      </p>
    </AuthShell>
  );
}
