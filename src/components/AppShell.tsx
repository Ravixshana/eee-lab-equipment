import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { SidebarFrame } from "@/components/SidebarFrame";
import { ROLE_LABEL, type Profile } from "@/lib/types";

/**
 * Sidebar layout for signed-in staff. On phones the menu hides behind a hamburger button.
 * `myLabs` are the labs assigned to a technical officer; their names replace "My labs".
 */
export function AppShell({
  profile,
  myLabs = [],
  children,
}: {
  profile: Profile;
  myLabs?: { id: string; name: string }[];
  children: React.ReactNode;
}) {
  const role = profile.role;
  return (
    <div className="min-h-screen md:flex">
      <SidebarFrame title="EEE Lab Equipment" subtitle={ROLE_LABEL[role]}>
        <nav aria-label="Workspace" className="flex flex-col gap-1">
          <Suspense fallback={null}>
            {role === "technician" &&
              (myLabs.length > 1 ? (
                <>
                  <NavLink href="/staff">All my labs</NavLink>
                  {myLabs.map((l) => (
                    <NavLink key={l.id} href={`/staff?lab=${l.id}`}>
                      {l.name}
                    </NavLink>
                  ))}
                </>
              ) : (
                <NavLink href="/staff">{myLabs[0]?.name ?? "My labs"}</NavLink>
              ))}
            {(role === "admin" || role === "lecturer") && <NavLink href="/staff">My labs</NavLink>}
            {role === "technician" && <NavLink href="/staff/maintenance">Maintenance</NavLink>}
            {role !== "admin" && <NavLink href="/lecturer">All labs</NavLink>}
            {role === "admin" && (
              <>
                <NavLink href="/admin?tab=pending">Approvals</NavLink>
                <NavLink href="/admin?tab=active">Accounts</NavLink>
                <NavLink href="/admin/settings">Settings</NavLink>
                <NavLink href="/lecturer">All labs</NavLink>
              </>
            )}
            <NavLink href="/staff/labels">Print QR labels</NavLink>
            <NavLink href="/staff/reports">Problem reports</NavLink>
            <NavLink href="/catalogue">Public catalogue</NavLink>
          </Suspense>
        </nav>

        <div className="mt-auto flex flex-col gap-0.5 border-t border-white/20 px-2 pt-3">
          <span className="break-words text-sm font-semibold">{profile.full_name || profile.email}</span>
          <span className="break-all text-[12.5px] text-nav-dim">{profile.email}</span>
          <form action={signOut}>
            <button type="submit" className="flex min-h-[44px] items-center text-[13.5px] text-white underline">
              Sign out
            </button>
          </form>
        </div>
      </SidebarFrame>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}