"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { isAssetId, isUuid } from "@/lib/ids";
import { REPORT_TYPES } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

const schema = z.object({
  type: z.enum(REPORT_TYPES, { message: "Choose what kind of problem it is." }),
  asset: z.string().trim().max(60).optional(),
  details: z.string().trim().min(5, "Please describe the problem (at least 5 characters).").max(900),
  contact: z.string().trim().max(200).optional(),
});

/** Anyone can report a problem; there is no login for students. */
export async function submitReport(_prev: FormState, formData: FormData): Promise<FormState> {
  // Hidden field that real people leave empty. Bots tend to fill it in.
  if (String(formData.get("website") ?? "") !== "") return { ok: "Thank you. Your report was sent." };

  const parsed = schema.safeParse({
    type: formData.get("type"),
    asset: formData.get("asset") ?? "",
    details: formData.get("details"),
    contact: formData.get("contact") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();

  // Link the report to the item when we can find it. Not required.
  let equipmentId: string | null = null;
  const hint = parsed.data.asset ?? "";
  if (hint) {
    const key = isUuid(hint) ? hint : hint.toUpperCase();
    if (isUuid(key) || isAssetId(key)) {
      const { data } = await supabase
        .from("public_equipment")
        .select("id")
        .eq(isUuid(key) ? "id" : "asset_id", key)
        .maybeSingle();
      equipmentId = data?.id ?? null;
    }
  }

  const { error } = await supabase.from("problem_reports").insert({
    equipment_id: equipmentId,
    asset_hint: hint || null,
    message: `${parsed.data.type}: ${parsed.data.details}`.slice(0, 1000),
    contact: parsed.data.contact || null,
  });
  if (error) return { error: "We could not send your report. Please try again in a moment." };

  return { ok: "Thank you. Your report was sent to the lab staff." };
}

/** Staff mark a report as handled. */
export async function setReportStatus(formData: FormData) {
  const { supabase } = await requireStaff("/staff/reports");
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") === "open" ? "open" : "resolved";
  if (!isUuid(id)) return;
  await supabase.from("problem_reports").update({ status }).eq("id", id);
  revalidatePath("/staff/reports");
}
