import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { updateUserAction } from "@/app/actions";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; q?: string }> }) {
  const lang = await getLang();
  const params = await searchParams;
  const admin = await requireUser();
  const search = (params.q || "").trim().toLowerCase();
  const filters = ["1 = 1"];
  const args: unknown[] = [];
  if (admin.role === "institution_admin" && admin.institution_id) {
    filters.push("institution_id = ?");
    args.push(admin.institution_id);
  }
  if (search) {
    filters.push("(LOWER(name) LIKE ? OR LOWER(email) LIKE ?)");
    args.push(`%${search}%`, `%${search}%`);
  }
  const users = await q<{ id: string; name: string; email: string; role: string; status: string; email_verified: number; created_at: string; courses: number }>(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.email_verified, u.created_at,
       (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = u.id) AS courses
     FROM users u WHERE ${filters.join(" AND ")} ORDER BY u.created_at DESC LIMIT 200`, args
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Users", "المستخدمين")} subtitle={t(lang, `${users.length} accounts. Role changes take effect immediately and end the user's sessions.`, `${users.length} حساب. تغيير الدور بيسري فورًا وبينهي جلسات المستخدم.`)} />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{t(lang, "User updated.", "بيانات المستخدم اتحدّثت.")}</p> : null}
      {params.error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{params.error}</p> : null}
      <form className="flex gap-2">
        <input name="q" defaultValue={search} placeholder={t(lang, "Search name or email", "ابحث بالاسم أو الإيميل")} className="input max-w-sm" />
        <button className="btn-ghost btn-sm">{t(lang, "Search", "بحث")}</button>
      </form>
      <Card>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>{t(lang, "User", "المستخدم")}</th><th>{t(lang, "Role", "الدور")}</th><th>{t(lang, "Status", "الحالة")}</th><th>{t(lang, "Joined", "تاريخ الانضمام")}</th><th>{t(lang, "Change", "تغيير")}</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-medium text-ink">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                    {u.courses ? <p className="text-[11px] text-slate-400">{u.courses} courses</p> : null}
                  </td>
                  <td><Badge tone={u.role === "super_admin" ? "purple" : u.role === "instructor" ? "brand" : "slate"}>{u.role.replace("_", " ")}</Badge></td>
                  <td><Badge tone={u.status === "active" ? "green" : "red"}>{u.status}</Badge></td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    <form action={updateUserAction} className="flex flex-wrap items-center gap-1.5">
                      <input type="hidden" name="userId" value={u.id} />
                      <select name="role" defaultValue={u.role} className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
                        <option value="student">{t(lang, "student", "طالب")}</option>
                        <option value="instructor">{t(lang, "instructor", "مدرّب")}</option>
                        <option value="institution_admin">{t(lang, "institution admin", "مدير مؤسسة")}</option>
                        <option value="super_admin">{t(lang, "super admin", "مدير عام")}</option>
                      </select>
                      <select name="status" defaultValue={u.status} className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
                        <option value="active">{t(lang, "active", "مفعّل")}</option>
                        <option value="suspended">{t(lang, "suspended", "موقوف")}</option>
                      </select>
                      <button className="btn-ghost btn-sm">{t(lang, "Save", "احفظ")}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
