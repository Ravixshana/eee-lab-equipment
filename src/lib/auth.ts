import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STAFF_ROLES, type Lab, type Profile, type Role } from "@/lib/types";

/** The signed-in user and their profile, loaded once per request. */
export const getAuth = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  if (user) {
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    profile = (data as Profile | null) ?? null;
  }
  return { supabase, user, profile };
});

/** Where each role lands after signing in. */
export function homeFor(role: Role | null | undefined): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "technician":
      return "/staff";
    case "lecturer":
      return "/lecturer";
    default:
      return "/account";
  }
}

export function isStaff(role: Role | null | undefined): boolean {
  return !!role && STAFF_ROLES.includes(role);
}

/** Page guard: signed in, approved, and one of the given roles. */
export async function requireRole(roles: Role[], nextPath?: string) {
  const { supabase, user, profile } = await getAuth();
  if (!user) {
    redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  }
  if (!profile || !isStaff(profile.role)) {
    redirect("/account");
  }
  if (!roles.includes(profile.role)) {
    redirect(homeFor(profile.role));
  }
  return { supabase, user, profile };
}

/** Page guard for any approved staff member. */
export async function requireStaff(nextPath?: string) {
  return requireRole(STAFF_ROLES, nextPath);
}

/**
 * Labs this person may add or edit equipment in. This only decides what the
 * screens offer; the database rules enforce it for real.
 */
export async function getEditableLabs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profile: Profile
): Promise<Lab[]> {
  const { data: labs } = await supabase.from("labs").select("*").order("sort_order").order("name");
  const all = (labs ?? []) as Lab[];

  if (profile.role === "admin") return all;

  if (profile.role === "technician") {
    const { data } = await supabase.from("lab_assignments").select("lab_id").eq("user_id", profile.id);
    const mine = new Set((data ?? []).map((r: { lab_id: string }) => r.lab_id));
    return all.filter((l) => mine.has(l.id));
  }

  if (profile.role === "lecturer") {
    const { data } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "lecturers_can_edit")
      .maybeSingle();
    return data?.value === "true" ? all : [];
  }

  return [];
}
