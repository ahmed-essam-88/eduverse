import Link from "next/link";
import {
  LayoutDashboard, BookOpen, ClipboardList, Award, CreditCard, Settings, Users, GraduationCap,
  BarChart3, ShieldCheck, FileSearch, Wallet, Flag, Layers, LogOut
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { Avatar, Badge } from "./ui";
import { SideNav, type NavItem } from "./SideNav";
import { logoutAction } from "@/app/actions";
import { getLang } from "@/lib/lang-server";
import { t, type Lang } from "@/lib/i18n";
import { LangToggle } from "./LangToggle";

function itemsFor(role: string, lang: Lang): NavItem[] {
  if (role === "super_admin" || role === "institution_admin") {
    return [
      { href: "/admin", label: t(lang, "Overview", "نظرة عامة"), icon: <LayoutDashboard /> },
      { href: "/admin/users", label: t(lang, "Users", "المستخدمون"), icon: <Users /> },
      { href: "/admin/courses", label: t(lang, "Courses", "الكورسات"), icon: <BookOpen /> },
      { href: "/admin/payments", label: t(lang, "Payments & plans", "المدفوعات والخطط"), icon: <Wallet /> },
      { href: "/admin/reports", label: t(lang, "Reports", "البلاغات"), icon: <Flag /> },
      { href: "/admin/audit", label: t(lang, "Audit log", "سجل العمليات"), icon: <FileSearch /> },
      { href: "/admin/settings", label: t(lang, "Settings", "الإعدادات"), icon: <Settings /> }
    ];
  }
  if (role === "instructor") {
    return [
      { href: "/instructor", label: t(lang, "Overview", "نظرة عامة"), icon: <BarChart3 /> },
      { href: "/instructor/courses", label: t(lang, "My courses", "كورساتي"), icon: <BookOpen /> },
      { href: "/instructor/grading", label: t(lang, "Grading", "التصحيح"), icon: <ClipboardList /> },
      { href: "/dashboard/settings", label: t(lang, "Account", "الحساب"), icon: <Settings /> }
    ];
  }
  return [
    { href: "/dashboard", label: t(lang, "Dashboard", "لوحة التحكم"), icon: <LayoutDashboard /> },
    { href: "/dashboard/courses", label: t(lang, "My courses", "كورساتي"), icon: <BookOpen /> },
    { href: "/dashboard/assignments", label: t(lang, "Assignments", "الواجبات"), icon: <ClipboardList /> },
    { href: "/dashboard/certificates", label: t(lang, "Certificates", "الشهادات"), icon: <Award /> },
    { href: "/dashboard/billing", label: t(lang, "Plan & billing", "الخطة والفوترة"), icon: <CreditCard /> },
    { href: "/dashboard/settings", label: t(lang, "Settings", "الإعدادات"), icon: <Settings /> }
  ];
}

const roleLabel = (lang: Lang): Record<string, string> => ({
  student: t(lang, "Student", "طالب"),
  instructor: t(lang, "Instructor", "مدرّس"),
  institution_admin: t(lang, "Institution admin", "مدير مؤسسة"),
  super_admin: t(lang, "Super admin", "مدير عام")
});

export async function AppShell({ user, children, wide }: { user: SessionUser; children: React.ReactNode; wide?: boolean }) {
  const lang = await getLang();
  const items = itemsFor(user.role, lang);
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
            <Link href="/courses" className="hidden text-sm font-medium text-slate-600 hover:text-ink sm:block">{t(lang, "Browse courses", "اتفرج على الكورسات")}</Link>
            <Badge tone="brand">{roleLabel(lang)[user.role] ?? user.role}</Badge>
            <LangToggle lang={lang} />
            <Link href="/dashboard/settings" className="flex items-center gap-2">
              <Avatar name={user.name} src={user.avatar_url} size={32} />
              <span className="hidden text-sm font-semibold text-ink sm:block">{user.name}</span>
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink" aria-label={t(lang, "Log out", "خروج")}>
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
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> {t(lang, "Secure session", "جلسة آمنة")}
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">{t(lang, "Your session is stored server-side and expires automatically. Password changes end all sessions.", "جلستك محفوظة على السيرفر وبتنتهي لوحدها. وتغيير كلمة السر بينهي كل الجلسات.")}</p>
            </div>
          </div>
        </aside>
        <main className={wide ? "min-w-0 flex-1" : "min-w-0 flex-1"}>{children}</main>
      </div>
    </div>
  );
}
