import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { InspectionForm } from "@/components/InspectionForm";
import { StatusBadge } from "@/components/StatusBadge";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { formatDate, todayInColombo } from "@/lib/format";
import { getOverview, staffNames } from "@/lib/queries";
import { RESULT_LABEL, type Inspection } from "@/lib/types";

export const metadata: Metadata = { title: "Record inspection" };

type Props = { params: Promise<{ id: string }> };

export default async function InspectPage({ params }: Props) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(["technician", "lecturer", "admin"], `/staff/equipment/${id}/inspect`);

  const item = await getOverview(supabase, id);
  if (!item) notFound();

  const labs = await getEditableLabs(supabase, profile);
  if (!labs.some((l) => l.id === item.lab_id)) redirect(`/equipment/${item.id}`);

  const [{ data }, names] = await Promise.all([
    supabase
      .from("inspections")
      .select("*")
      .eq("equipment_id", item.id)
      .order("inspected_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    staffNames(supabase),
  ]);
  const recent = (data ?? []) as Inspection[];

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href={`/staff?lab=${item.lab_id}`}>{item.lab_name}</Link> / {item.asset_id}
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">Record inspection</h1>
        <div className="card flex flex-col gap-1 px-4 py-3">
          <span className="text-[15px] font-semibold">{item.name}</span>
          <span className="font-mono text-[12.5px] text-muted">
            {item.asset_id} · {item.lab_name}
          </span>
          <span className="pt-1">
            <StatusBadge status={item.status} />
          </span>
        </div>
      </div>

      <InspectionForm equipmentId={item.id} today={todayInColombo()} currentStatus={item.status} />

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading" className="card">
          <div className="flex items-baseline justify-between gap-3 px-4 py-3">
            <h2 id="recent-heading" className="text-base font-semibold">
              Recent inspections
            </h2>
            <Link href={`/staff/equipment/${item.id}/history`} className="text-sm font-semibold">
              Full history
            </Link>
          </div>
          <ul>
            {recent.map((i) => (
              <li key={i.id} className="flex flex-col gap-0.5 border-t border-line px-4 py-2.5 text-sm">
                <span className="font-semibold">
                  {formatDate(i.inspected_on)} · {RESULT_LABEL[i.result]}
                </span>
                <span className="text-[13px] text-muted">By {names[i.inspected_by] ?? "a staff member"}</span>
                {i.notes && <span className="whitespace-pre-line text-[13.5px]">{i.notes}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
