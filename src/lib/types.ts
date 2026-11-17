export type Role = "pending" | "technician" | "lecturer" | "admin" | "disabled";
export const STAFF_ROLES: Role[] = ["technician", "lecturer", "admin"];

export const ROLE_LABEL: Record<Role, string> = {
  pending: "Waiting for approval",
  technician: "TO / Instructor",
  lecturer: "Lecturer",
  admin: "Admin",
  disabled: "Disabled",
};

export type Status = "available" | "in_use" | "under_maintenance" | "out_of_service";
export const STATUSES: Status[] = ["available", "in_use", "under_maintenance", "out_of_service"];
export const STATUS_LABEL: Record<Status, string> = {
  available: "Available",
  in_use: "In use",
  under_maintenance: "Under maintenance",
  out_of_service: "Out of service",
};
// Full class names are written out so Tailwind can see them.
export const STATUS_STYLE: Record<Status, string> = {
  available: "bg-[#DDF2E7] text-[#0B5A3A]",
  in_use: "bg-[#E1E8FA] text-[#1F3E8A]",
  under_maintenance: "bg-[#FDEBCB] text-[#7A4300]",
  out_of_service: "bg-[#FBE0E0] text-[#8A1C1C]",
};

export type InspectionResult = "pass" | "needs_attention" | "fail";
export const RESULTS: InspectionResult[] = ["pass", "needs_attention", "fail"];
export const RESULT_LABEL: Record<InspectionResult, string> = {
  pass: "Pass",
  needs_attention: "Needs attention",
  fail: "Fail",
};

export type MaintenanceKind = "repair" | "part_added" | "replacement" | "calibration" | "cleaning" | "other";
export const MAINTENANCE_KINDS: MaintenanceKind[] = ["repair", "part_added", "replacement", "calibration", "cleaning", "other"];
export const MAINTENANCE_LABEL: Record<MaintenanceKind, string> = {
  repair: "Repair",
  part_added: "Part or item added",
  replacement: "Replacement",
  calibration: "Calibration",
  cleaning: "Cleaning or service",
  other: "Other work",
};

export type MediaKind = "photo" | "serial_photo" | "video";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  requested_role: Role | null;
  requested_note: string | null;
  created_at: string;
  approved_at: string | null;
}

export interface Lab {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sort_order: number;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  sort_order: number;
}

/** What students may see (the public_equipment view). */
export interface PublicEquipment {
  id: string;
  asset_id: string;
  name: string;
  category_name: string;
  custom_category: string | null;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  status: Status;
  lab_name: string;
  location_detail: string | null;
  usage_video_url: string | null;
  public_note: string | null;
  last_inspection: string | null;
  updated_at: string;
}

export interface MediaRow {
  id: string;
  equipment_id: string;
  kind: MediaKind;
  storage_path: string;
  caption: string | null;
  created_at: string;
}

/** Full record for signed-in staff (the equipment_overview view). */
export interface EquipmentOverview {
  id: string;
  asset_id: string;
  name: string;
  category_id: string;
  category_name: string;
  category_code: string;
  custom_category: string | null;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  status: Status;
  lab_id: string;
  lab_name: string;
  lab_code: string;
  location_detail: string | null;
  usage_video_url: string | null;
  public_note: string | null;
  staff_note: string | null;
  created_at: string;
  updated_at: string;
  last_inspection: string | null;
  last_result: InspectionResult | null;
  media_count: number;
  has_serial_photo: boolean;
  inspection_due: boolean;
}

export interface Inspection {
  id: string;
  equipment_id: string;
  inspected_on: string;
  inspected_by: string;
  result: InspectionResult;
  status_after: Status | null;
  notes: string | null;
  evidence_path: string | null;
  created_at: string;
}

/** One piece of maintenance work on an item (technical officers only). */
export interface MaintenanceRecord {
  id: string;
  equipment_id: string;
  kind: MaintenanceKind;
  performed_on: string;
  description: string;
  parts_added: string | null;
  status_after: Status | null;
  performed_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProblemReport {
  id: string;
  equipment_id: string | null;
  asset_hint: string | null;
  message: string;
  contact: string | null;
  status: "open" | "resolved";
  created_at: string;
}

export interface HistoryRow {
  id: number;
  table_name: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  changed_by: string | null;
  changed_at: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
}

/** Result of a form submitted through a server action. */
export interface FormState {
  error?: string;
  ok?: string;
}
