"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [path, query] = href.split("?");
  const want = new URLSearchParams(query ?? "");

  // Some links share a path and differ only by ?tab= (admin) or ?lab= (a technician's labs).
  let active = pathname === path;
  if (active) {
    if (want.has("tab")) active = want.get("tab") === (search.get("tab") ?? "pending");
    else if (want.has("lab")) active = want.get("lab") === search.get("lab");
    else if (path === "/staff") active = !search.get("lab");
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[44px] items-center rounded-lg px-3 text-[14.5px] no-underline ${
        active ? "bg-nav-active font-semibold text-white hover:text-white" : "text-nav-text hover:bg-nav-active hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}