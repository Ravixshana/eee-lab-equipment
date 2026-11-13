import type { Metadata } from "next";
import Link from "next/link";
import { setReportStatus } from "@/app/actions/reports";
import { requireStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { first, isUuid } from "@/lib/ids";
import type { EquipmentOverview, ProblemReport } from "@/lib/types";

export const metadata: Metadata = { title: "Problem reports" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function ReportsPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase } = await requireStaff("/staff/reports");
  const view = first(sp.status) === "resolved" ? "resolved" : "open";

  const [{ data }, { count: openCount }, { count: resolvedCount }] = await Promise.all([
    supabase
      .from("problem_reports")
      .select("*")
      .eq("status", view)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("problem_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("problem_reports").select("id", { count: "exact", head: true }).eq("status", "resolved"),
  ]);
  const reports = (data ?? []) as ProblemReport[];

  // Look up the items the reports point at, so each one links to its record.
  const linked = [...new Set(reports.map((r) => r.equipment_id).filter((v): v is string => !!v && isUuid(v)))];
  const items = new Map<string, Pick<EquipmentOverview, "id" | "asset_id" | "name" | "lab_name">>();
  if (linked.length > 0) {
    const { data: rows } = await supabase
      .from("equipment_overview")
      .select("id, asset_id, name, lab_name")
      .in("id", linked);
    for (const r of rows ?? []) items.set(r.id, r);
  }

  const tab = (key: "open" | "resolved", label: string, n: number | null) => (
    <Link
      href={`/staff/reports?status=${key}`}
      aria-current={view === key ? "page" : undefined}
      className={`btn ${view === key ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
    >
      {label} <span className="font-mono">{n ?? 0}</span>
    </Link>
  );

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold leading-tight">Problem reports</h1>
        <p className="text-sm text-muted">
          Sent by students and visitors from the equipment pages: damaged or unreadable labels, faulty or missing
          equipment, and wrong information.
        </p>
      </div>

      <nav aria-label="Report status" className="flex gap-2">
        {tab("open", "Open", openCount)}
        {tab("resolved", "Resolved", resolvedCount)}
      </nav>

      {reports.length === 0 ? (
        <p className="card px-4 py-6 text-sm text-muted">
          {view === "open" ? "No open reports. Nothing needs attention." : "No resolved reports yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((r) => {
            const item = r.equipment_id ? items.get(r.equipment_id) : undefined;
            return (
              <li key={r.id} className="card flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13px] text-muted">{formatDateTime(r.created_at)}</span>
                  {item ? (
                    <Link href={`/equipment/${item.id}`} className="text-sm font-semibold">
                      {item.name} ({item.asset_id})
                    </Link>
                  ) : (
                    <span className="text-sm text-muted">
                      {r.asset_hint ? `Item typed by reporter: ${r.asset_hint}` : "No item given"}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed">{r.message}</p>
                {r.contact && <p className="text-[13px] text-muted">Contact: {r.contact}</p>}
                <form action={setReportStatus} className="flex">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="status" value={view === "open" ? "resolved" : "open"} />
                  <button type="submit" className="btn btn-quiet">
                    {view === "open" ? "Mark as resolved" : "Reopen"}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
