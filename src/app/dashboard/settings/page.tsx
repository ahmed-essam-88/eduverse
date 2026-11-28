import { redirect } from "next/navigation";
import { KeyRound, UserRound } from "lucide-react";
import { requireUser, homeFor } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { changePasswordAction, updateProfileAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  if (user.role === "super_admin" || user.role === "institution_admin") redirect(homeFor(user.role));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Account settings" subtitle="Your profile and security." />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Saved.</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><UserRound className="h-4 w-4" /> Profile</h2>
        <form action={updateProfileAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">Full name</label>
              <input id="name" name="name" defaultValue={user.name} required className="input" />
            </div>
            <div>
              <label className="label">Email</label>
              <input value={user.email} disabled className="input bg-slate-50" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="headline">Headline</label>
            <input id="headline" name="headline" defaultValue={user.headline ?? ""} className="input" placeholder="Computer science student" />
          </div>
          <div>
            <label className="label" htmlFor="bio">About you</label>
            <textarea id="bio" name="bio" defaultValue={user.bio ?? ""} className="input min-h-[100px]" placeholder="A short bio" />
          </div>
          <button className="btn-primary">Save profile</button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-base font-bold"><KeyRound className="h-4 w-4" /> Password</h2>
        <p className="mt-1 text-xs text-slate-500">Changing your password signs out every other session.</p>
        <form action={changePasswordAction} className="mt-4 space-y-4">
          <div>
            <label className="label" htmlFor="current">Current password</label>
            <input id="current" name="current" type="password" required className="input" autoComplete="current-password" />
          </div>
          <div>
            <label className="label" htmlFor="password">New password</label>
            <input id="password" name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
          </div>
          <button className="btn-dark">Update password</button>
        </form>
      </Card>
    </div>
  );
}
