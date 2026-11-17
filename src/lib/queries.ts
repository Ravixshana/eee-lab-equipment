import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanSearch, isAssetId, isUuid } from "@/lib/ids";
import type {
  Category,
  EquipmentOverview,
  HistoryRow,
  Lab,
  MaintenanceRecord,
  MediaRow,
  PublicEquipment,
} from "@/lib/types";

// Supabase returns at most 1000 rows per request. A department's lab inventory
// is well inside that; the staff pages use this ceiling explicitly.
const MAX_ROWS = 1000;
export const PAGE_SIZE = 20;

export async function listLabs(sb: SupabaseClient): Promise<Lab[]> {
  const { data } = await sb.from("labs").select("*").order("sort_order").order("name");
  return (data ?? []) as Lab[];
}

export async function listCategories(sb: SupabaseClient): Promise<Category[]> {
  const { data } = await sb.from("categories").select("*").order("sort_order").order("name");
  return (data ?? []) as Category[];
}

export interface PublicSearch {
  q?: string;
  category?: string;
  lab?: string;
  status?: string;
  page?: number;
}

/** Public catalogue search: only the fields students may see. */
export async function searchPublic(
  sb: SupabaseClient,
  { q = "", category = "", lab = "", status = "", page = 1 }: PublicSearch
): Promise<{ rows: PublicEquipment[]; total: number }> {
  let query = sb.from("public_equipment").select("*", { count: "exact" });

  const text = cleanSearch(q);
  if (text) {
    query = query.or(
      `name.ilike.%${text}%,asset_id.ilike.%${text}%,serial_number.ilike.%${text}%,manufacturer.ilike.%${text}%`
    );
  }
  if (category) query = query.eq("category_name", category);
  if (lab) query = query.eq("lab_name", lab);
  if (status) query = query.eq("status", status);

  const from = (Math.max(1, page) - 1) * PAGE_SIZE;
  const { data, count } = await query
    .order("asset_id", { ascending: true })
    .range(from, from + PAGE_SIZE - 1);

  return { rows: (data ?? []) as PublicEquipment[], total: count ?? 0 };
}

/** One item for the public page. `key` is the stable id or an asset ID. */
export async function getPublicEquipment(sb: SupabaseClient, key: string): Promise<PublicEquipment | null> {
  const decoded = decodeURIComponent(key).trim();
  let query = sb.from("public_equipment").select("*");
  if (isUuid(decoded)) {
    query = query.eq("id", decoded.toLowerCase());
  } else if (isAssetId(decoded.toUpperCase())) {
    query = query.eq("asset_id", decoded.toUpperCase());
  } else {
    return null;
  }
  const { data } = await query.maybeSingle();
  return (data as PublicEquipment | null) ?? null;
}

export async function listPublicMedia(sb: SupabaseClient, equipmentId: string): Promise<MediaRow[]> {
  const { data } = await sb
    .from("public_equipment_media")
    .select("*")
    .eq("equipment_id", equipmentId)
    .order("created_at", { ascending: true });
  return (data ?? []) as MediaRow[];
}

export function publicMediaUrl(sb: SupabaseClient, path: string): string {
  return sb.storage.from("equipment-media").getPublicUrl(path).data.publicUrl;
}

/** Every equipment record for signed-in staff, newest asset IDs last. */
export async function listOverview(sb: SupabaseClient): Promise<EquipmentOverview[]> {
  const { data } = await sb
    .from("equipment_overview")
    .select("*")
    .order("asset_id", { ascending: true })
    .range(0, MAX_ROWS - 1);
  return (data ?? []) as EquipmentOverview[];
}

export async function getOverview(sb: SupabaseClient, id: string): Promise<EquipmentOverview | null> {
  if (!isUuid(id)) return null;
  const { data } = await sb.from("equipment_overview").select("*").eq("id", id).maybeSingle();
  return (data as EquipmentOverview | null) ?? null;
}

/** id -> display name for approved staff (no emails). */
export async function staffNames(sb: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await sb.from("staff_names").select("id, name");
  const map: Record<string, string> = {};
  for (const r of (data ?? []) as { id: string; name: string }[]) map[r.id] = r.name;
  return map;
}

export async function getSettings(sb: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await sb.from("app_settings").select("key, value");
  const map: Record<string, string> = {};
  for (const r of (data ?? []) as { key: string; value: string }[]) map[r.key] = r.value;
  return map;
}

export async function equipmentHistory(sb: SupabaseClient, equipmentId: string): Promise<HistoryRow[]> {
  const { data } = await sb.rpc("equipment_history", { p_equipment: equipmentId });
  return (data ?? []) as HistoryRow[];
}

/** Why an item needs attention, or null when it does not. */
export function attentionReason(e: EquipmentOverview): string | null {
  if (e.status === "out_of_service") return "Out of service";
  if (e.status === "under_maintenance") return "Under maintenance";
  if (e.inspection_due) return e.last_inspection ? "Inspection overdue" : "Never inspected";
  return null;
}

/** Items missing the two required photos (at least two, one of the serial number). */
export function mediaProblem(e: EquipmentOverview): string | null {
  if (!e.has_serial_photo) return "Serial photo missing";
  if (e.media_count < 2) return "Add another photo";
  return null;
}

/** Newest maintenance records first. Only technicians and admins can read this table. */
export async function listMaintenance(sb: SupabaseClient, limit = 300): Promise<MaintenanceRecord[]> {
  const { data } = await sb
    .from("maintenance_records")
    .select("*")
    .order("performed_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as MaintenanceRecord[];
}

export async function getMaintenance(sb: SupabaseClient, id: string): Promise<MaintenanceRecord | null> {
  if (!isUuid(id)) return null;
  const { data } = await sb.from("maintenance_records").select("*").eq("id", id).maybeSingle();
  return (data as MaintenanceRecord | null) ?? null;
}