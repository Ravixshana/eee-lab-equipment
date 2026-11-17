import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { EquipmentForm } from "@/components/EquipmentForm";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { first } from "@/lib/ids";
import { listCategories } from "@/lib/queries";

export const metadata: Metadata = { title: "Add equipment" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function NewEquipmentPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireRole(["technician", "lecturer", "admin"], "/staff/equipment/new");

  const [labs, categories] = await Promise.all([getEditableLabs(supabase, profile), listCategories(supabase)]);

  // Put the lab the person came from first, so it is the one preselected.
  const wanted = first(sp.lab);
  const ordered = [...labs].sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/staff">{ordered.length === 1 ? ordered[0].name : "Equipment"}</Link> / Add equipment
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">Add equipment</h1>
      </div>

      {ordered.length === 0 ? (
        <Alert kind="info">
          You are not assigned to a lab, so you cannot add equipment yet. Ask a department admin to assign your lab.
        </Alert>
      ) : (
        <>
          <p className="text-sm text-muted">
            Save the details first. Then you can add the photos and video on the next screen. Each item needs at least
            two photos, one of them showing the serial number.
          </p>
          <EquipmentForm mode="create" labs={ordered} categories={categories} />
        </>
      )}
    </div>
  );
}
