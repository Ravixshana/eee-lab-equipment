import { RESULT_LABEL, STATUS_LABEL, type HistoryRow, type InspectionResult, type Status } from "@/lib/types";

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  category_id: "Category",
  custom_category: "Other category",
  serial_number: "Serial number",
  manufacturer: "Manufacturer",
  model: "Model",
  status: "Status",
  lab_id: "Lab",
  location_detail: "Place in lab",
  usage_video_url: "Usage video link",
  public_note: "Public note",
  staff_note: "Staff note",
};

export interface Diff {
  field: string;
  from: string;
  to: string;
}

function show(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (field === "status" && typeof value === "string") return STATUS_LABEL[value as Status] ?? value;
  if (field === "lab_id" || field === "category_id") return "changed";
  return String(value);
}

/** Fields that differ between the old and new version of an equipment record. */
export function diffFields(row: HistoryRow): Diff[] {
  if (row.table_name !== "equipment" || row.action !== "UPDATE" || !row.old_data || !row.new_data) return [];
  const out: Diff[] = [];
  for (const key of Object.keys(FIELD_LABEL)) {
    if (row.old_data[key] !== row.new_data[key]) {
      out.push({ field: FIELD_LABEL[key], from: show(key, row.old_data[key]), to: show(key, row.new_data[key]) });
    }
  }
  return out;
}

/** One-line description of an audit entry. */
export function describeChange(row: HistoryRow): string {
  const data = row.new_data ?? row.old_data ?? {};
  switch (row.table_name) {
    case "equipment":
      if (row.action === "INSERT") return "Equipment added";
      if (row.action === "DELETE") return "Equipment deleted";
      return "Details edited";
    case "inspections": {
      const result = data["result"] as InspectionResult | undefined;
      return `Inspection recorded${result ? `: ${RESULT_LABEL[result] ?? result}` : ""}`;
    }
    case "equipment_media": {
      const kind = data["kind"];
      const what = kind === "video" ? "video" : kind === "serial_photo" ? "serial-number photo" : "photo";
      return row.action === "DELETE" ? `Removed a ${what}` : `Added a ${what}`;
    }
    default:
      return row.action;
  }
}
