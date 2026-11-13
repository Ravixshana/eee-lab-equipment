"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import type { FormState, MediaKind } from "@/lib/types";

const KINDS: MediaKind[] = ["photo", "serial_photo", "video"];
const PATH_RE = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,100}$/;

function refresh(equipmentId: string) {
  revalidatePath(`/equipment/${equipmentId}`);
  revalidatePath(`/staff/equipment/${equipmentId}/edit`);
  revalidatePath("/staff");
}

/**
 * Called after the browser has uploaded a file straight to storage.
 * The database and storage rules both check that the user may edit this lab.
 */
export async function addMedia(equipmentId: string, kind: MediaKind, storagePath: string): Promise<FormState> {
  const { supabase } = await requireRole(["technician", "lecturer", "admin"]);

  if (!isUuid(equipmentId) || !KINDS.includes(kind) || !PATH_RE.test(storagePath)) {
    return { error: "That file could not be attached." };
  }
  if (!storagePath.startsWith(`${equipmentId}/`)) return { error: "That file belongs to a different item." };

  const { error } = await supabase
    .from("equipment_media")
    .insert({ equipment_id: equipmentId, kind, storage_path: storagePath });
  if (error) {
    await supabase.storage.from("equipment-media").remove([storagePath]);
    return { error: friendlyDbError(error) };
  }
  refresh(equipmentId);
  return { ok: "Added." };
}

export async function deleteMedia(mediaId: string): Promise<FormState> {
  const { supabase } = await requireRole(["technician", "lecturer", "admin"]);
  if (!isUuid(mediaId)) return { error: "That file no longer exists." };

  const { data: row } = await supabase
    .from("equipment_media")
    .select("equipment_id, storage_path")
    .eq("id", mediaId)
    .maybeSingle();
  if (!row) return { error: "That file no longer exists." };

  const { data, error } = await supabase.from("equipment_media").delete().eq("id", mediaId).select("id");
  if (error) return { error: friendlyDbError(error) };
  if (!data?.length) return { error: "You are not allowed to remove this file." };

  await supabase.storage.from("equipment-media").remove([row.storage_path]);
  refresh(row.equipment_id);
  return { ok: "Removed." };
}
