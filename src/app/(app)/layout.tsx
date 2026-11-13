import { AppShell } from "@/components/AppShell";
import { requireStaff } from "@/lib/auth";

// Everything under here needs an approved staff account. Pages add role checks.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  return <AppShell profile={profile}>{children}</AppShell>;
}
