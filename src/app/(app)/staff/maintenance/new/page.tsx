import type { Metadata } from "next";
import Link from "next/link";
import { MaintenanceForm } from "@/components/MaintenanceForm";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { todayInColombo } from "@/lib/format";
import { first, isUuid } from "@/lib/ids";
import { listOverview } from "@/lib/queries";

export const metadata: Metadata = { title: "Add maintenance record" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function NewMaintenancePage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireRole(["technician", "admin"], "/staff/maintenance/new");

  const [labs, overview] = await Promise.all([getEditableLabs(supabase, profile), listOverview(supabase)]);
  const labIds = new Set(labs.map((l) => l.id));
  const choices = overview
    .filter((e) => labIds.has(e.lab_id))
    .map((e) => ({ id: e.id, label: `${e.name} (${e.asset_id}, ${e.lab_name})` }));

  const wanted = first(sp.equipment);
  const selectedId = isUuid(wanted) && choices.some((c) => c.id === wanted) ? wanted : "";

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/staff/maintenance">Maintenance</Link> / New record
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">Add maintenance record</h1>
      </div>
      {choices.length === 0 ? (
        <div className="card px-4 py-3 text-sm">There is no equipment in your labs yet.</div>
      ) : (
        <MaintenanceForm mode="create" today={todayInColombo()} choices={choices} selectedId={selectedId} />
      )}
    </div>
  );
}