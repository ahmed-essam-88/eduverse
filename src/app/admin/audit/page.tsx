import { getLang } from "@/lib/lang-server";
import { t } from "@/lib/i18n";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  const lang = await getLang();
  await requireUser();
  const rows = await q<{ id: string; action: string; entity: string | null; entity_id: string | null; meta: string | null; created_at: string; actor: string | null }>(
    `SELECT a.id, a.action, a.entity, a.entity_id, a.meta, a.created_at, u.name AS actor
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 200`
  );
  return (
    <div className="space-y-6">
      <PageHeader title={t(lang, "Audit log", "سجل العمليات")} subtitle={t(lang, "Sensitive actions are recorded with the actor and timestamp. IP addresses are stored hashed.", "العمليات الحساسة بتتسجل مع صاحبها ووقتها. عناوين IP بتتخزن مشفّرة.")} />
      <Card>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>{t(lang, "When", "الوقت")}</th><th>{t(lang, "Actor", "المنفّذ")}</th><th>{t(lang, "Action", "العملية")}</th><th>{t(lang, "Entity", "العنصر")}</th><th>{t(lang, "Details", "التفاصيل")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(r.created_at)}</td>
                  <td>{r.actor ?? "system"}</td>
                  <td className="font-mono text-xs">{r.action}</td>
                  <td className="text-xs">{r.entity ?? "—"}</td>
                  <td className="max-w-[280px] truncate text-xs text-slate-500">{r.meta ?? "—"}</td>
                </tr>
              ))}
              {!rows.length ? <tr><td colSpan={5} className="text-center text-slate-500">{t(lang, "Nothing logged yet.", "مفيش عمليات متسجلة لسه.")}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
