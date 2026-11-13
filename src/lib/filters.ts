import { attentionReason } from "@/lib/queries";
import type { EquipmentOverview } from "@/lib/types";

export interface OverviewFilter {
  q: string;
  lab: string; // lab id
  category: string; // category id
  status: string;
  attention: boolean;
}

/** Reads the filter fields from a query string. Used by the page and the CSV export. */
export function readFilter(get: (key: string) => string): OverviewFilter {
  return {
    q: get("q").trim().slice(0, 60),
    lab: get("lab"),
    category: get("category"),
    status: get("status"),
    attention: get("attention") === "1",
  };
}

export function applyFilter(rows: EquipmentOverview[], f: OverviewFilter): EquipmentOverview[] {
  const needle = f.q.toLowerCase();
  return rows.filter(
    (e) =>
      (!f.lab || e.lab_id === f.lab) &&
      (!f.category || e.category_id === f.category) &&
      (!f.status || e.status === f.status) &&
      (!f.attention || attentionReason(e) !== null) &&
      (!needle ||
        [e.name, e.asset_id, e.serial_number ?? "", e.manufacturer ?? "", e.model ?? ""].some((v) =>
          v.toLowerCase().includes(needle)
        ))
  );
}

/** Query string for the same filter, so links and the export match what is on screen. */
export function filterQuery(f: Partial<OverviewFilter>, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.lab) p.set("lab", f.lab);
  if (f.category) p.set("category", f.category);
  if (f.status) p.set("status", f.status);
  if (f.attention) p.set("attention", "1");
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}
