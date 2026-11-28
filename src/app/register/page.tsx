import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { registerAction } from "@/app/actions";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string; role?: string }> }) {
  const params = await searchParams;
  const role = params.role === "instructor" ? "instructor" : "student";
  return (
    <AuthShell
      title="Create your account"
      subtitle="Free to join. Learn or teach."
      footer={<p>Already have an account? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link></p>}
    >
      {params.error ? <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form action={registerAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" required minLength={2} className="input" placeholder="Your name" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" placeholder="you@example.com" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" placeholder="At least 8 characters" autoComplete="new-password" />
        </div>
        <div>
          <span className="label">I am joining as</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="radio" name="role" value="student" defaultChecked={role === "student"} className="accent-brand-500" /> Student
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="radio" name="role" value="instructor" defaultChecked={role === "instructor"} className="accent-brand-500" /> Instructor
            </label>
          </div>
        </div>
        <button className="btn-primary w-full">Create account</button>
      </form>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        By creating an account you agree to use the platform responsibly. Email verification is optional and can be enforced by the administrator.
      </p>
    </AuthShell>
  );
}
