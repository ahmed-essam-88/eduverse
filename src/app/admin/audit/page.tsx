import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requireUser();
  const rows = await q<{ id: string; action: string; entity: string | null; entity_id: string | null; meta: string | null; created_at: string; actor: string | null }>(
    `SELECT a.id, a.action, a.entity, a.entity_id, a.meta, a.created_at, u.name AS actor
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 200`
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" subtitle="Sensitive actions are recorded with the actor and timestamp. IP addresses are stored hashed." />
      <Card>
        <div className="table-wrap border-0">
          <table className="table">
            <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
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
              {!rows.length ? <tr><td colSpan={5} className="text-center text-slate-500">Nothing logged yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
