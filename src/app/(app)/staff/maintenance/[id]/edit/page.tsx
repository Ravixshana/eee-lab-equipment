import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MaintenanceForm } from "@/components/MaintenanceForm";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { todayInColombo } from "@/lib/format";
import { getMaintenance, getOverview } from "@/lib/queries";

export const metadata: Metadata = { title: "Edit maintenance record" };

type Props = { params: Promise<{ id: string }> };

export default async function EditMaintenancePage({ params }: Props) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(["technician", "admin"], `/staff/maintenance/${id}/edit`);

  const record = await getMaintenance(supabase, id);
  if (!record) notFound();
  const item = await getOverview(supabase, record.equipment_id);
  if (!item) notFound();

  const labs = await getEditableLabs(supabase, profile);
  if (!labs.some((l) => l.id === item.lab_id)) redirect("/staff/maintenance?error=You%20can%20only%20edit%20records%20for%20your%20own%20labs.");

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/staff/maintenance">Maintenance</Link> / Edit record
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">Edit maintenance record</h1>
      </div>
      <MaintenanceForm
        mode="edit"
        today={todayInColombo()}
        record={record}
        itemLabel={`${item.name} (${item.asset_id}, ${item.lab_name})`}
      />
    </div>
  );
}