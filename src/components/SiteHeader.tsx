import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { getAuth, homeFor, isStaff } from "@/lib/auth";

export async function SiteHeader() {
  const { user, profile } = await getAuth();
  const staff = isStaff(profile?.role);

  return (
    <header className="no-print">
      <div className="bg-accent-soft">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2.5">
          <Link href="/" aria-label="University of Jaffna, EEE Lab Equipment, home" className="flex items-center no-underline">
            <img src="/logo-emblem.png" alt="" width={48} height={48} className="h-12 w-12 sm:hidden" />
            <img src="/logo-full.png" alt="" width={296} height={68} className="hidden h-[68px] w-auto sm:block" />
          </Link>
          <div className="min-w-0 text-right">
            <div className="hidden text-[11px] font-semibold tracking-wider text-accent sm:block">
              DEPARTMENT OF ELECTRICAL &amp; ELECTRONIC ENGINEERING
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-accent sm:hidden">UNIVERSITY OF JAFFNA · EEE</div>
            <div className="text-lg font-semibold leading-tight text-ink sm:text-xl">Lab Equipment</div>
          </div>
        </div>
      </div>

      <div className="on-dark border-b-4 border-gold bg-nav text-white">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-0.5 px-1.5 text-[14.5px] sm:px-3">
          <Link href="/catalogue" className="flex min-h-[44px] items-center px-2.5 text-nav-text hover:bg-nav-active hover:text-white sm:px-3">
            Catalogue
          </Link>
          <Link href="/scan" className="flex min-h-[44px] items-center px-2.5 text-nav-text hover:bg-nav-active hover:text-white sm:px-3">
            Scan QR
          </Link>
          <Link href="/report" className="flex min-h-[44px] items-center px-2.5 text-nav-text hover:bg-nav-active hover:text-white sm:px-3">
            <span className="sm:hidden">Report</span>
            <span className="hidden sm:inline">Report a problem</span>
          </Link>
          {user ? (
            <>
              <Link
                href={staff ? homeFor(profile?.role) : "/account"}
                className="flex min-h-[44px] items-center px-2.5 font-semibold text-white hover:bg-nav-active sm:px-3"
              >
                {staff ? "My workspace" : "My account"}
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex min-h-[44px] items-center px-2.5 text-nav-text hover:bg-nav-active hover:text-white sm:px-3"
                >
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="flex min-h-[44px] items-center px-2.5 font-semibold text-white hover:bg-nav-active sm:px-3">
              <span className="sm:hidden">Sign in</span>
              <span className="hidden sm:inline">Staff sign in</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
