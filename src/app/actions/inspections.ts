"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-errors";
import { todayInColombo } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import type { FormState } from "@/lib/types";

const optText = (max: number) =>
  z
    .preprocess((v) => (v == null ? "" : v), z.string().trim().max(max, `Keep this under ${max} characters.`))
    .transform((s) => (s === "" ? null : s));

const schema = z.object({
  inspected_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the test date."),
  result: z.enum(["pass", "needs_attention", "fail"], { message: "Choose the result." }),
  status_after: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.enum(["available", "in_use", "under_maintenance", "out_of_service"]).nullable()
  ),
  notes: optText(1000),
  evidence_path: optText(200),
});

export interface InspectionState extends FormState {
  /** Where the browser should go after a successful save. */
  href?: string;
}

/**
 * Records one inspection. Each test is a new row, so earlier monthly records
 * are never overwritten. Any evidence file was uploaded by the browser first.
 */
export async function recordInspection(
  equipmentId: string,
  _prev: InspectionState,
  formData: FormData
): Promise<InspectionState> {
  const { supabase, user } = await requireRole(["technician", "lecturer", "admin"]);
  if (!isUuid(equipmentId)) return { error: "That item no longer exists." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (v.inspected_on > todayInColombo()) return { error: "The test date cannot be in the future." };
  if (v.evidence_path && !v.evidence_path.startsWith(`${equipmentId}/`)) {
    return { error: "That attachment belongs to a different item." };
  }

  const { error } = await supabase.from("inspections").insert({
    equipment_id: equipmentId,
    inspected_on: v.inspected_on,
    inspected_by: user.id,
    result: v.result,
    status_after: v.status_after,
    notes: v.notes,
    evidence_path: v.evidence_path,
  });
  if (error) {
    if (v.evidence_path) await supabase.storage.from("inspection-evidence").remove([v.evidence_path]);
    return { error: friendlyDbError(error) };
  }

  revalidatePath("/staff");
  revalidatePath("/lecturer");
  revalidatePath(`/equipment/${equipmentId}`);
  return { ok: "Inspection saved.", href: `/staff/equipment/${equipmentId}/history?saved=1` };
}
