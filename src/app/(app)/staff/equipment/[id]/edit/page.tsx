import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { deleteEquipment } from "@/app/actions/equipment";
import { Alert } from "@/components/Alert";
import { EquipmentForm } from "@/components/EquipmentForm";
import { Flash } from "@/components/Flash";
import { MediaManager, type MediaItem } from "@/components/MediaManager";
import { StatusBadge } from "@/components/StatusBadge";
import { getEditableLabs, requireRole } from "@/lib/auth";
import { first } from "@/lib/ids";
import { getOverview, listCategories, mediaProblem, publicMediaUrl } from "@/lib/queries";
import type { MediaKind } from "@/lib/types";

export const metadata: Metadata = { title: "Edit equipment" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditEquipmentPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireRole(["technician", "lecturer", "admin"], `/staff/equipment/${id}/edit`);

  const item = await getOverview(supabase, id);
  if (!item) notFound();

  const labs = await getEditableLabs(supabase, profile);
  // Not your lab (or no edit rights): show the read-only public page instead.
  if (!labs.some((l) => l.id === item.lab_id)) redirect(`/equipment/${item.id}`);

  const [categories, { data: mediaRows }] = await Promise.all([
    listCategories(supabase),
    supabase
      .from("equipment_media")
      .select("id, kind, storage_path")
      .eq("equipment_id", item.id)
      .order("created_at", { ascending: true }),
  ]);

  const media: MediaItem[] = (mediaRows ?? []).map((m: { id: string; kind: MediaKind; storage_path: string }) => ({
    id: m.id,
    kind: m.kind,
    url: publicMediaUrl(supabase, m.storage_path),
  }));
  const missing = mediaProblem(item);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href={`/staff?lab=${item.lab_id}`}>{item.lab_name}</Link> / {item.asset_id}
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">{item.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={item.status} />
          <span className="font-mono text-[13px] text-muted">{item.asset_id}</span>
          <span className="text-sm text-muted">{item.lab_name}</span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={`/staff/equipment/${item.id}/inspect`} className="btn btn-secondary">
            Record inspection
          </Link>
          <Link href={`/staff/equipment/${item.id}/history`} className="btn btn-quiet">
            History
          </Link>
          <Link href={`/staff/labels?ids=${item.id}`} className="btn btn-quiet">
            Print QR label
          </Link>
          <Link href={`/equipment/${item.id}`} className="btn btn-quiet">
            View public page
          </Link>
        </div>
      </div>

      {first(sp.created) === "1" && (
        <Alert kind="ok">Equipment added. Now add at least two photos, one showing the serial number.</Alert>
      )}
      <Flash error={first(sp.error)} />
      {missing && first(sp.created) !== "1" && <Alert kind="info">{missing}. Add the photos below.</Alert>}

      <EquipmentForm mode="edit" labs={labs} categories={categories} initial={item} />

      <section aria-labelledby="media-heading" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="media-heading" className="text-base font-semibold">
          Photos and video
        </h2>
        <MediaManager equipmentId={item.id} items={media} />
      </section>

      {profile.role === "admin" && (
        <section aria-labelledby="danger-heading" className="card flex flex-col gap-3 border-[#8A1C1C] p-5 sm:p-6">
          <h2 id="danger-heading" className="text-base font-semibold text-[#8A1C1C]">
            Delete this item
          </h2>
          <p className="text-sm text-muted">
            This removes the item together with its photos, videos and the whole inspection history. It cannot be
            undone. If the instrument is only retired, set its status to Out of service instead.
          </p>
          <form action={deleteEquipment} className="flex flex-wrap items-center gap-4">
            <input type="hidden" name="id" value={item.id} />
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" required className="h-5 w-5" />I understand this cannot be undone
            </label>
            <button type="submit" className="btn btn-danger">
              Delete permanently
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
