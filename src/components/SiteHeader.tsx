import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { SiteHeaderFrame } from "@/components/SiteHeaderFrame";
import { getAuth, homeFor, isStaff } from "@/lib/auth";

const LINK =
  "flex min-h-[44px] items-center rounded-lg px-3 text-nav-text no-underline hover:bg-nav-active hover:text-white md:rounded-none";
const LINK_STRONG =
  "flex min-h-[44px] items-center rounded-lg px-3 font-semibold text-white no-underline hover:bg-nav-active hover:text-white md:rounded-none";

export async function SiteHeader() {
  const { user, profile } = await getAuth();
  const staff = isStaff(profile?.role);

  // The menu is only shown after someone has chosen "Student or visitor" (or signed in),
  // so the frame hides it on the first page and the sign-in page.
  return (
    <SiteHeaderFrame>
      <Link href="/" className={user ? LINK : LINK_STRONG}>
        {user ? "Home" : "Back to first page"}
      </Link>
      <Link href="/catalogue" className={LINK}>
        Catalogue
      </Link>
      <Link href="/scan" className={LINK}>
        Scan QR
      </Link>
      <Link href="/report" className={LINK}>
        Report a problem
      </Link>
      {user ? (
        <>
          <Link href={staff ? homeFor(profile?.role) : "/account"} className={LINK_STRONG}>
            {staff ? "My workspace" : "My account"}
          </Link>
          <form action={signOut}>
            <button type="submit" className={`${LINK} w-full text-left md:w-auto`}>
              Sign out
            </button>
          </form>
        </>
      ) : null}
    </SiteHeaderFrame>
  );
}