import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { GraduationCap, ShieldCheck, Sparkles, Award } from "lucide-react";

export async function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const lang = await getLang();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-emerald-500"><GraduationCap className="h-5 w-5" /></span>
          <span className="text-xl font-black tracking-tight">EDUVERSE</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight">{title}</h2>
          <p className="mt-3 text-sm leading-7 text-slate-300">{subtitle}</p>
          <ul className="mt-8 space-y-4 text-sm text-slate-300">
            <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {t(lang, "Self-hosted sessions, bcrypt password hashing", "جلسات مستضافة بنفسك وتشفير كلمات السر بـ bcrypt")}</li>
            <li className="flex gap-3"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" /> {t(lang, "Self-host it and it runs locally, no paid API keys", "استضفها بنفسك وبتشتغل محليًا، بدون مفاتيح API مدفوعة")}</li>
            <li className="flex gap-3"><Award className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> {t(lang, "Verifiable certificates", "شهادات قابلة للتحقق")}</li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">{t(lang, "EDUVERSE · self-hosted learning management", "EDUVERSE · منصة تعلم مستضافة بنفسك")}</p>
      </div>
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-emerald-500 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-lg font-black tracking-tight">EDUVERSE</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6 text-sm text-slate-500">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
