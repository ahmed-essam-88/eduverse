import Link from "next/link";
import { cn, initials, pct } from "@/lib/utils";

export function Card({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return <div id={id} className={cn("card", className)}>{children}</div>;
}

export function CardBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("p-5 sm:p-6", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {icon ? <span className="text-brand-500">{icon}</span> : null}
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

const tones: Record<string, string> = {
  brand: "bg-brand-50 text-brand-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  slate: "bg-slate-100 text-slate-600",
  purple: "bg-violet-50 text-violet-700"
};

export function Badge({ children, tone = "slate", className }: { children: React.ReactNode; tone?: keyof typeof tones | string; className?: string }) {
  return <span className={cn("badge", tones[tone] || tones.slate, className)}>{children}</span>;
}

export function ProgressBar({ value, className, tone = "brand" }: { value: number; className?: string; tone?: "brand" | "green" }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}>
      <div className={cn("h-full rounded-full transition-all", tone === "green" ? "bg-emerald-500" : "bg-brand-500")} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 64, stroke = 6 }: { value: number; size?: number; stroke?: number }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e8ecf6" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#3563ff" strokeWidth={stroke} strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-ink text-[13px] font-bold">{value}%</text>
    </svg>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-2 p-10 text-center">
      <p className="text-base font-semibold text-ink">{title}</p>
      {body ? <p className="max-w-md text-sm text-slate-500">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700" style={{ width: size, height: size, fontSize: size / 2.8 }}>
      {initials(name) || "?"}
    </span>
  );
}

export function CourseCard({ course, href, footer, lang = "en" }: { course: { title: string; subtitle?: string | null; slug?: string; level?: string; duration_minutes?: number; lesson_count?: number; instructor_name?: string | null; category_name?: string | null; cover_url?: string | null; price_cents?: number }; href: string; footer?: React.ReactNode; lang?: "en" | "ar" }) {
  const tr = (en: string, ar: string) => (lang === "ar" ? ar : en);
  const levelLabel = (lvl: string) =>
    lang === "ar" ? ({ beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم" } as Record<string, string>)[lvl.toLowerCase()] || lvl : lvl;
  return (
    <Link href={href} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-glow">
      <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-500">
        {course.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-2xl font-black tracking-tight text-white/90">{course.title.slice(0, 2).toUpperCase()}</div>
        )}
        {course.category_name ? <span className="absolute left-3 top-3 rounded-full bg-black/30 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">{course.category_name}</span> : null}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-bold leading-snug text-ink group-hover:text-brand-600">{course.title}</h3>
        {course.subtitle ? <p className="mt-1 line-clamp-2 text-sm text-slate-500">{course.subtitle}</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {course.instructor_name ? <span>{course.instructor_name}</span> : null}
          {course.lesson_count ? <span>· {course.lesson_count} {tr("lessons", "درس")}</span> : null}
          {course.level ? <span className="capitalize">· {levelLabel(course.level)}</span> : null}
        </div>
        {footer ? <div className="mt-4">{footer}</div> : null}
      </div>
    </Link>
  );
}

export function ScorePill({ score, max }: { score: number; max: number }) {
  const value = pct(score, max);
  return <Badge tone={value >= 70 ? "green" : value >= 50 ? "amber" : "red"}>{value}%</Badge>;
}
