import Link from "next/link";
import {
  LayoutDashboard, BookOpen, ClipboardList, Award, CreditCard, Settings, Users, GraduationCap,
  BarChart3, ShieldCheck, FileSearch, Wallet, Flag, Layers, LogOut
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { Avatar, Badge } from "./ui";
import { SideNav, type NavItem } from "./SideNav";
import { logoutAction } from "@/app/actions";

function itemsFor(role: string): NavItem[] {
  if (role === "super_admin" || role === "institution_admin") {
    return [
      { href: "/admin", label: "Overview", icon: <LayoutDashboard /> },
      { href: "/admin/users", label: "Users", icon: <Users /> },
      { href: "/admin/courses", label: "Courses", icon: <BookOpen /> },
      { href: "/admin/payments", label: "Payments & plans", icon: <Wallet /> },
      { href: "/admin/reports", label: "Reports", icon: <Flag /> },
      { href: "/admin/audit", label: "Audit log", icon: <FileSearch /> },
      { href: "/admin/settings", label: "Settings", icon: <Settings /> }
    ];
  }
  if (role === "instructor") {
    return [
      { href: "/instructor", label: "Overview", icon: <BarChart3 /> },
      { href: "/instructor/courses", label: "My courses", icon: <BookOpen /> },
      { href: "/instructor/grading", label: "Grading", icon: <ClipboardList /> },
      { href: "/dashboard/settings", label: "Account", icon: <Settings /> }
    ];
  }
  return [
    { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
    { href: "/dashboard/courses", label: "My courses", icon: <BookOpen /> },
    { href: "/dashboard/assignments", label: "Assignments", icon: <ClipboardList /> },
    { href: "/dashboard/certificates", label: "Certificates", icon: <Award /> },
    { href: "/dashboard/billing", label: "Plan & billing", icon: <CreditCard /> },
    { href: "/dashboard/settings", label: "Settings", icon: <Settings /> }
  ];
}

const roleLabel: Record<string, string> = {
  student: "Student",
  instructor: "Instructor",
  institution_admin: "Institution admin",
  super_admin: "Super admin"
};

export function AppShell({ user, children, wide }: { user: SessionUser; children: React.ReactNode; wide?: boolean }) {
  const items = itemsFor(user.role);
  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-lg font-black tracking-tight text-ink">EDUVERSE</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/courses" className="hidden text-sm font-medium text-slate-600 hover:text-ink sm:block">Browse courses</Link>
            <Badge tone="brand">{roleLabel[user.role] ?? user.role}</Badge>
            <Link href="/dashboard/settings" className="flex items-center gap-2">
              <Avatar name={user.name} src={user.avatar_url} size={32} />
              <span className="hidden text-sm font-semibold text-ink sm:block">{user.name}</span>
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink" aria-label="Log out">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="lg:w-60 lg:shrink-0">
          <div className="lg:sticky lg:top-24">
            <SideNav items={items} />
            <div className="mt-6 hidden rounded-2xl border border-slate-200/80 bg-white p-4 lg:block">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Secure session
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">Your session is stored server-side and expires automatically. Password changes end all sessions.</p>
            </div>
          </div>
        </aside>
        <main className={wide ? "min-w-0 flex-1" : "min-w-0 flex-1"}>{children}</main>
      </div>
    </div>
  );
}
