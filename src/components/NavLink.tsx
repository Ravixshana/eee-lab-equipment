"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [path, query] = href.split("?");

  // Admin tabs share a path, so compare the query string for those.
  const active =
    pathname === path && (!query || new URLSearchParams(query).get("tab") === (search.get("tab") ?? "pending"));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[44px] items-center rounded-lg px-3 text-[14.5px] no-underline ${
        active ? "bg-nav-active font-semibold text-white" : "text-nav-text hover:bg-nav-active hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}
