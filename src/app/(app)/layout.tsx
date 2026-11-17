import { AppShell } from "@/components/AppShell";
import { getEditableLabs, requireStaff } from "@/lib/auth";

// Everything under here needs an approved staff account. Pages add role checks.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireStaff();
  // A technical officer's menu shows the names of the labs assigned to them.
  const labs = profile.role === "technician" ? await getEditableLabs(supabase, profile) : [];
  return (
    <AppShell profile={profile} myLabs={labs.map((l) => ({ id: l.id, name: l.name }))}>
      {children}
    </AppShell>
  );
}