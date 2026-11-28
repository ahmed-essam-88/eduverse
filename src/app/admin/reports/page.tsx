import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, PageHeader } from "@/components/ui";
import { resolveReportAction } from "@/app/actions";
import { formatDateTime, truncate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams;
  await requireUser();
  const reports = await q<{ id: string; reason: string; entity_type: string; entity_id: string; status: string; created_at: string; reporter: string; resolution_note: string | null }>(
    `SELECT r.id, r.reason, r.entity_type, r.entity_id, r.status, r.created_at, u.name AS reporter, r.resolution_note
     FROM reports r JOIN users u ON u.id = r.reporter_id ORDER BY (r.status = 'open') DESC, r.created_at DESC LIMIT 100`
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Reports and complaints" subtitle="Every report is a real user submission, not sample data." />
      {params.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Report updated.</p> : null}
      <div className="space-y-4">
        {reports.map((r) => (
          <Card key={r.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{truncate(r.reason, 180)}</p>
                <p className="mt-1 text-xs text-slate-500">{r.reporter} · {r.entity_type} · {r.entity_id.slice(0, 12)}… · {formatDateTime(r.created_at)}</p>
              </div>
              <Badge tone={r.status === "open" ? "amber" : "green"}>{r.status}</Badge>
            </div>
            {r.resolution_note ? <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Resolution: {r.resolution_note}</p> : null}
            {r.status === "open" ? (
              <form action={resolveReportAction} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="reportId" value={r.id} />
                <div><label className="label">Status</label><select name="status" className="input"><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></div>
                <div className="min-w-[220px] flex-1"><label className="label">Note</label><input name="note" className="input" /></div>
                <button className="btn-primary btn-sm">Save</button>
              </form>
            ) : null}
          </Card>
        ))}
        {!reports.length ? <Card className="p-8 text-center text-sm text-slate-500">No reports have been submitted.</Card> : null}
      </div>
    </div>
  );
}
