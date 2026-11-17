"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-errors";
import { todayInColombo } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import type { FormState } from "@/lib/types";

// Only technical officers (and admins) may keep maintenance records.
const WRITERS = ["technician", "admin"] as const;

const optText = (max: number) =>
  z
    .preprocess((v) => (v == null ? "" : v), z.string().trim().max(max, `Keep this under ${max} characters.`))
    .transform((s) => (s === "" ? null : s));

const fields = {
  kind: z.enum(["repair", "part_added", "replacement", "calibration", "cleaning", "other"], {
    message: "Choose the type of work.",
  }),
  performed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of the work."),
  description: z
    .string()
    .trim()
    .min(3, "Describe the work in a few words.")
    .max(1000, "Keep the description under 1000 characters."),
  parts_added: optText(500),
};

const createSchema = z.object({
  ...fields,
  equipment_id: z.string().uuid("Choose the equipment."),
  status_after: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.enum(["available", "in_use", "under_maintenance", "out_of_service"]).nullable()
  ),
});
const updateSchema = z.object(fields);

export interface MaintenanceState extends FormState {
  /** Where the browser should go after a successful save. */
  href?: string;
}

export async function createMaintenance(_prev: MaintenanceState, formData: FormData): Promise<MaintenanceState> {
  const { supabase, user } = await requireRole([...WRITERS]);

  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.performed_on > todayInColombo()) return { error: "The date of the work cannot be in the future." };

  const { error } = await supabase.from("maintenance_records").insert({ ...v, performed_by: user.id });
  if (error) return { error: friendlyDbError(error) };

  revalidatePath("/staff");
  revalidatePath("/staff/maintenance");
  revalidatePath(`/equipment/${v.equipment_id}`);
  return { ok: "Maintenance record saved.", href: "/staff/maintenance?done=saved" };
}

export async function updateMaintenance(id: string, _prev: MaintenanceState, formData: FormData): Promise<MaintenanceState> {
  const { supabase } = await requireRole([...WRITERS]);
  if (!isUuid(id)) return { error: "That record no longer exists." };

  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.performed_on > todayInColombo()) return { error: "The date of the work cannot be in the future." };

  const { data, error } = await supabase.from("maintenance_records").update(parsed.data).eq("id", id).select("id");
  if (error) return { error: friendlyDbError(error) };
  // Row Level Security hides rows you may not edit, so "0 rows changed" means no permission.
  if (!data || data.length === 0) return { error: "You are not allowed to edit this record." };

  revalidatePath("/staff/maintenance");
  return { ok: "Changes saved.", href: "/staff/maintenance?done=saved" };
}