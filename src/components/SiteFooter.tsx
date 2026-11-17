"use client";

import { usePathname } from "next/navigation";

/** Footer of the public pages. Left out on the first page, which only offers the "continue as" choice. */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/login") return null;
  return (
    <footer className="no-print mx-auto max-w-5xl px-4 pb-10 pt-2 text-[13px] text-muted">
      Department of Electrical and Electronic Engineering, University of Jaffna. Missing or unreadable QR label?{" "}
      <a href="/report">Report it</a>.
    </footer>
  );
}