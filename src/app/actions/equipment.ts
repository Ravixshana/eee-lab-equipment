"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import type { FormState } from "@/lib/types";

const WRITERS = ["technician", "lecturer", "admin"] as const;

// Empty text boxes become null; too-long text becomes an error message.
const optText = (max: number) =>
  z
    .preprocess((v) => (v == null ? "" : v), z.string().trim().max(max, `Keep this under ${max} characters.`))
    .transform((s) => (s === "" ? null : s));

const detailFields = {
  name: z.string().trim().min(2, "Enter the equipment name.").max(120, "Keep the name under 120 characters."),
  category_id: z.string().uuid("Choose a category."),
  custom_category: optText(80),
  serial_number: optText(80),
  manufacturer: optText(80),
  model: optText(80),
  lab_id: z.string().uuid("Choose a lab."),
  location_detail: optText(120),
  status: z.enum(["available", "in_use", "under_maintenance", "out_of_service"], {
    message: "Choose a status.",
  }),
  usage_video_url: optText(500).refine(
    (v) => v === null || /^https?:\/\/\S+$/i.test(v),
    "The link must start with http:// or https://"
  ),
  public_note: optText(500),
  staff_note: optText(1000),
};

const createSchema = z.object({
  ...detailFields,
  asset_id: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{2,39}$/, "Asset ID may use capital letters, numbers and dashes only, e.g. EEE-ELX-DSO-001."),
});
const updateSchema = z.object(detailFields);

export async function createEquipment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireRole([...WRITERS]);

  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data, error } = await supabase.from("equipment").insert(parsed.data).select("id").single();
  if (error || !data) return { error: friendlyDbError(error ?? { message: "" }) };

  revalidatePath("/staff");
  revalidatePath("/lecturer");
  redirect(`/staff/equipment/${data.id}/edit?created=1`);
}

export async function updateEquipment(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireRole([...WRITERS]);
  if (!isUuid(id)) return { error: "That item no longer exists." };

  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data, error } = await supabase.from("equipment").update(parsed.data).eq("id", id).select("id");
  if (error) return { error: friendlyDbError(error) };
  // Row Level Security hides rows you may not edit, so "0 rows changed" means no permission.
  if (!data || data.length === 0) return { error: "You are not allowed to edit this item." };

  revalidatePath("/staff");
  revalidatePath("/lecturer");
  revalidatePath(`/equipment/${id}`);
  return { ok: "Saved." };
}

/** Next free asset ID for a lab and category, e.g. EEE-ELX-DSO-003. */
export async function suggestAssetId(labId: string, categoryId: string): Promise<string | null> {
  const { supabase } = await requireRole([...WRITERS]);
  if (!isUuid(labId) || !isUuid(categoryId)) return null;
  const { data, error } = await supabase.rpc("next_asset_id", { p_lab: labId, p_category: categoryId });
  return error ? null : ((data as string | null) ?? null);
}

/** Admin only. Removes the item with its photos, videos and inspection history. */
export async function deleteEquipment(formData: FormData) {
  const { supabase } = await requireRole(["admin"]);
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/staff");

  const [{ data: media }, { data: inspections }] = await Promise.all([
    supabase.from("equipment_media").select("storage_path").eq("equipment_id", id),
    supabase.from("inspections").select("evidence_path").eq("equipment_id", id),
  ]);

  const { data: removed, error } = await supabase.from("equipment").delete().eq("id", id).select("id");
  if (error || !removed?.length) redirect(`/staff/equipment/${id}/edit?error=delete`);

  // Files are removed after the rows, so a failure never leaves a broken record behind.
  const mediaPaths = (media ?? []).map((m: { storage_path: string }) => m.storage_path);
  const evidencePaths = (inspections ?? [])
    .map((i: { evidence_path: string | null }) => i.evidence_path)
    .filter((p: string | null): p is string => !!p);
  if (mediaPaths.length) await supabase.storage.from("equipment-media").remove(mediaPaths);
  if (evidencePaths.length) await supabase.storage.from("inspection-evidence").remove(evidencePaths);

  revalidatePath("/staff");
  revalidatePath("/lecturer");
  redirect("/staff?done=deleted");
}
