"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { drawerClasses, useDrawer } from "@/components/useDrawer";

/**
 * Frame for the staff / admin menu.
 *  - Phones (below 768px): a bar with the emblem, a centred title and a hamburger
 *    button. The button opens the menu as a side menu that slides in from the left.
 *  - Bigger screens: the normal sidebar, always open, no button.
 */
export function SidebarFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  useDrawer({ open, setOpen, pathname, opener, firstFocus: closer });

  return (
    <aside className="on-dark no-print bg-nav text-white max-md:sticky max-md:top-0 max-md:z-30 md:sticky md:top-0 md:flex md:h-screen md:w-[260px] md:flex-none md:flex-col md:gap-5 md:self-start md:overflow-y-auto md:px-4 md:py-6">
      <div className="grid grid-cols-[44px_1fr_44px] items-center gap-1 border-b-4 border-gold px-2 py-2 md:flex md:gap-3 md:border-0 md:p-0 md:px-2">
        <img src="/logo-emblem.png" alt="" width={40} height={40} className="h-10 w-10 flex-none justify-self-center" />
        <Link href="/" className="flex min-w-0 flex-col text-center text-white no-underline hover:text-white md:text-left">
          <span className="text-[17px] font-semibold leading-tight">{title}</span>
          <span className="text-[12.5px] text-nav-dim">{subtitle}</span>
        </Link>
        <button
          ref={opener}
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="workspace-menu"
          onClick={() => setOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-nav-active md:hidden"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      {/* Dark backdrop behind the side menu (phones only). Tap it to close. */}
      {open && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" aria-hidden="true" onClick={() => setOpen(false)} />}

      {/* Phones: slides in from the left when the button is pressed. Bigger screens: always shown. */}
      <div
        id="workspace-menu"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className={`flex flex-col gap-5 md:flex-1 ${drawerClasses(open)} max-md:px-4 max-md:pb-6 md:overflow-visible`}
      >
        <div className="-mx-4 flex items-center justify-between gap-2 border-b-4 border-gold px-4 py-2 md:hidden">
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[17px] font-semibold">{title}</span>
            <span className="text-[12.5px] text-nav-dim">{subtitle}</span>
          </span>
          <button
            ref={closer}
            type="button"
            aria-label="Close menu"
            onClick={() => {
              setOpen(false);
              opener.current?.focus();
            }}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-white hover:bg-nav-active"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </aside>
  );
}