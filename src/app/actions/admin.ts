"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";

function back(path: string, key: "done" | "error", value: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`);
}

const decisionSchema = z.object({
  user_id: z.string().uuid(),
  decision: z.enum(["approve", "save", "reject", "disable", "reactivate"]),
  role: z.enum(["technician", "lecturer", "admin"]).optional(),
});

/** Approve, change, reject, disable or reactivate an account. Admin only. */
export async function reviewAccount(formData: FormData) {
  const { supabase, user } = await requireRole(["admin"]);
  const tab = String(formData.get("tab") ?? "pending");
  const path = `/admin?tab=${tab === "active" || tab === "disabled" ? tab : "pending"}`;

  const parsed = decisionSchema.safeParse({
    user_id: formData.get("user_id"),
    decision: formData.get("decision"),
    role: formData.get("role") || undefined,
  });
  if (!parsed.success) back(path, "error", "That request was not valid.");
  const { user_id, decision, role } = parsed.data;

  // Stops an admin from locking themselves out.
  if (user_id === user.id) back(path, "error", "You cannot change your own account.");

  let newRole: "technician" | "lecturer" | "admin" | "disabled" | "pending";
  if (decision === "approve" || decision === "save") {
    if (!role) back(path, "error", "Choose a role first.");
    newRole = role;
  } else if (decision === "reactivate") {
    newRole = "pending";
  } else {
    newRole = "disabled";
  }

  const update: Record<string, unknown> = { role: newRole };
  if (decision === "approve") {
    update.approved_at = new Date().toISOString();
    update.approved_by = user.id;
  }
  const { data, error } = await supabase.from("profiles").update(update).eq("id", user_id).select("id");
  if (error || !data?.length) back(path, "error", error ? friendlyDbError(error) : "Account not found.");

  // Only technicians are limited to specific labs, so lab assignments follow the role.
  const labIds = formData
    .getAll("lab_ids")
    .map(String)
    .filter((id) => isUuid(id));
  const { error: clearError } = await supabase.from("lab_assignments").delete().eq("user_id", user_id);
  if (clearError) back(path, "error", friendlyDbError(clearError));
  if (newRole === "technician" && labIds.length > 0) {
    const { error: assignError } = await supabase
      .from("lab_assignments")
      .insert(labIds.map((lab_id) => ({ user_id, lab_id })));
    if (assignError) back(path, "error", friendlyDbError(assignError));
  }

  revalidatePath("/admin");
  const messages = {
    approve: "Account approved.",
    save: "Changes saved.",
    reject: "Request rejected.",
    disable: "Account disabled.",
    reactivate: "Account moved back to pending.",
  } as const;
  back(path, "done", messages[decision]);
}

const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export async function saveSettings(formData: FormData) {
  const { supabase, user } = await requireRole(["admin"]);
  const path = "/admin/settings";

  const interval = parseInt(String(formData.get("inspection_interval_days") ?? ""), 10);
  if (!Number.isInteger(interval) || interval < 1 || interval > 366) {
    back(path, "error", "Inspection interval must be between 1 and 366 days.");
  }

  const domains = String(formData.get("allowed_email_domains") ?? "")
    .split(/[,\s]+/)
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
  if (domains.some((d) => !DOMAIN_RE.test(d))) {
    back(path, "error", "Email domains must look like example.ac.lk, separated by commas.");
  }
  // If the admin's own domain is missing they could not sign in next time.
  const myDomain = (user.email ?? "").split("@")[1]?.toLowerCase();
  if (domains.length > 0 && myDomain && !domains.includes(myDomain)) {
    back(path, "error", `Include your own email domain (${myDomain}) in the list, or you could not sign in again.`);
  }

  const rows = [
    { key: "lecturers_can_edit", value: formData.get("lecturers_can_edit") === "on" ? "true" : "false" },
    { key: "inspection_interval_days", value: String(interval) },
    { key: "allowed_email_domains", value: domains.join(",") },
  ];
  for (const row of rows) {
    const { data, error } = await supabase.from("app_settings").update({ value: row.value }).eq("key", row.key).select("key");
    if (error || !data?.length) back(path, "error", error ? friendlyDbError(error) : "Could not save the settings.");
  }

  revalidatePath("/", "layout");
  back(path, "done", "Settings saved.");
}

const labSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,6}$/, "Code must be 2 to 6 capital letters or digits."),
  name: z.string().trim().min(2, "Enter a name.").max(80),
});

async function addNamed(table: "labs" | "categories", formData: FormData, label: string) {
  const { supabase } = await requireRole(["admin"]);
  const path = "/admin/settings";
  const parsed = labSchema.safeParse({ code: formData.get("code"), name: formData.get("name") });
  if (!parsed.success) back(path, "error", parsed.error.issues[0].message);

  const { data: last } = await supabase
    .from(table)
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from(table).insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) {
    back(path, "error", error.code === "23505" ? `That ${label} code or name already exists.` : friendlyDbError(error));
  }
  revalidatePath("/", "layout");
  back(path, "done", `${label[0].toUpperCase()}${label.slice(1)} added.`);
}

export async function addLab(formData: FormData) {
  await addNamed("labs", formData, "lab");
}

export async function addCategory(formData: FormData) {
  await addNamed("categories", formData, "category");
}
