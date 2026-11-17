import type { Metadata } from "next";
import Link from "next/link";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/StatusBadge";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { first } from "@/lib/ids";
import { listMaintenance, listOverview, staffNames } from "@/lib/queries";
import { MAINTENANCE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Maintenance" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function MaintenancePage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  // Technical officers only (admins are allowed too, for support).
  const { supabase, profile } = await requireRole(["technician", "admin"], "/staff/maintenance");

  const [labs, overview, records, names] = await Promise.all([
    getEditableLabs(supabase, profile),
    listOverview(supabase),
    listMaintenance(supabase),
    staffNames(supabase),
  ]);

  const labIds = new Set(labs.map((l) => l.id));
  const items = new Map(overview.map((e) => [e.id, e]));
  const labParam = first(sp.lab);
  const activeLab = labs.find((l) => l.id === labParam) ?? null;

  // Only records for equipment in this person's labs (admins: all labs).
  const rows = records.filter((r) => {
    const item = items.get(r.equipment_id);
    return item && labIds.has(item.lab_id) && (!activeLab || item.lab_id === activeLab.id);
  });

  const heading = labs.length === 1 ? `${labs[0].name}: maintenance` : "Maintenance";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold leading-tight">{heading}</h1>
          <p className="text-sm text-muted">Repairs, parts added and other work on equipment. You can edit a record later.</p>
        </div>
        {labs.length > 0 && (
          <Link href="/staff/maintenance/new" className="btn btn-primary">
            + Add record
          </Link>
        )}
      </div>

      <Flash done={first(sp.done)} error={first(sp.error)} />

      {labs.length === 0 && (
        <div className="card px-4 py-3 text-sm">No lab is assigned to your account yet. Ask a department admin to assign your lab.</div>
      )}

      {labs.length > 1 && (
        <nav aria-label="Labs" className="flex flex-wrap gap-2">
          <Link
            href="/staff/maintenance"
            aria-current={!activeLab ? "page" : undefined}
            className={`btn ${!activeLab ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
          >
            All my labs
          </Link>
          {labs.map((l) => (
            <Link
              key={l.id}
              href={`/staff/maintenance?lab=${l.id}`}
              aria-current={activeLab?.id === l.id ? "page" : undefined}
              className={`btn ${activeLab?.id === l.id ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
            >
              {l.name}
            </Link>
          ))}
        </nav>
      )}

      <section className="card">
        <p aria-live="polite" className="px-4 py-2.5 text-sm text-muted">
          {rows.length === 0 ? "No maintenance records yet." : `${rows.length} record${rows.length === 1 ? "" : "s"}, newest first`}
        </p>

        {rows.length > 0 && (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[820px] border-collapse">
              <caption className="sr-only">Maintenance records</caption>
              <thead className="bg-surface">
                <tr>
                  <th scope="col" className="th">Date</th>
                  <th scope="col" className="th">Equipment</th>
                  <th scope="col" className="th">Work</th>
                  <th scope="col" className="th">Parts or items added</th>
                  <th scope="col" className="th">By</th>
                  <th scope="col" className="th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const item = items.get(r.equipment_id)!;
                  return (
                    <tr key={r.id} className="border-t border-line align-top">
                      <td className="td whitespace-nowrap">{formatDate(r.performed_on)}</td>
                      <td className="td">
                        <div className="flex flex-col gap-1">
                          <Link href={`/equipment/${item.id}`} className="font-semibold text-ink no-underline hover:underline">
                            {item.name}
                          </Link>
                          <span className="font-mono text-[12.5px] text-muted">
                            {item.asset_id} · {item.lab_name}
                          </span>
                          <span>
                            <StatusBadge status={item.status} />
                          </span>
                        </div>
                      </td>
                      <td className="td">
                        <div className="flex flex-col gap-1">
                          <span className="w-fit rounded-md bg-accent-soft px-2 py-0.5 text-[12.5px] text-ink">
                            {MAINTENANCE_LABEL[r.kind]}
                          </span>
                          <span className="whitespace-pre-line text-[14px]">{r.description}</span>
                        </div>
                      </td>
                      <td className="td whitespace-pre-line text-[14px]">{r.parts_added ?? <span className="text-muted">None</span>}</td>
                      <td className="td text-muted">
                        {names[r.performed_by] ?? "A staff member"}
                        {r.updated_by && (
                          <span className="block text-[12.5px]">Edited by {names[r.updated_by] ?? "a staff member"}</span>
                        )}
                      </td>
                      <td className="td">
                        <Link href={`/staff/maintenance/${r.id}/edit`} className="flex min-h-[44px] items-center px-2 font-semibold">
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}