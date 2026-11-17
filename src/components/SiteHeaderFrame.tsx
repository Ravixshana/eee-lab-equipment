"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { drawerClasses, useDrawer } from "@/components/useDrawer";

/** The first page and the sign-in page only offer the "continue as" choice, so they have no menu. */
const ENTRY_PAGES = ["/", "/login"];

/**
 * Header of the public pages.
 *  - Top band: university emblem and name on every page.
 *  - Menu links (children): a blue bar on bigger screens; on phones a hamburger
 *    button opens them as a side menu. Hidden on the first page and sign-in page.
 */
export function SiteHeaderFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const entry = ENTRY_PAGES.includes(pathname);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  useDrawer({ open, setOpen, pathname, opener, firstFocus: closer });

  return (
    <header className="no-print">
      {/* Top band: the university logo on the university's light blue. */}
      <div className={`border-b-4 border-gold bg-accent-soft ${entry ? "" : "md:border-b-0"}`}>
        {/* Phones: emblem left, text centred, hamburger right (the empty column keeps the text centred).
            768px and up: full logo on the left, text on the right. */}
        <div className="mx-auto grid max-w-5xl grid-cols-[48px_1fr_48px] items-center gap-2 px-3 py-2.5 md:flex md:justify-between md:gap-4 md:px-4">
          <Link href="/" aria-label="University of Jaffna, EEE Lab Equipment, first page" className="flex items-center no-underline">
            <img src="/logo-emblem.png" alt="" width={48} height={48} className="h-12 w-12 md:hidden" />
            <img src="/logo-full.png" alt="" width={296} height={68} className="hidden h-[68px] w-auto md:block" />
          </Link>
          <div className="min-w-0 text-center md:text-right">
            <div className="text-[10.5px] font-semibold leading-tight tracking-wider text-accent md:text-[11px]">
              DEPARTMENT OF ELECTRICAL &amp; ELECTRONIC ENGINEERING
            </div>
            <div className="mt-0.5 text-lg font-semibold leading-tight text-ink md:text-xl">Lab Equipment</div>
          </div>
          {entry ? (
            <span aria-hidden="true" className="md:hidden" />
          ) : (
            <button
              ref={opener}
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen(true)}
              className="flex h-12 w-12 items-center justify-center rounded-lg text-accent hover:bg-white md:hidden"
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {!entry && (
        <>
          {/* Dark backdrop behind the side menu (phones only). Tap it to close. */}
          {open && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" aria-hidden="true" onClick={() => setOpen(false)} />}

          <div
            id="site-menu"
            className={`on-dark bg-nav text-white md:block md:border-b-4 md:border-gold ${drawerClasses(open)}`}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b-4 border-gold px-4 py-2 md:hidden">
              <span className="text-[17px] font-semibold">Menu</span>
              <button
                ref={closer}
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  setOpen(false);
                  opener.current?.focus();
                }}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-nav-active"
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-col gap-1 p-3 text-[15px] md:flex-row md:flex-wrap md:items-center md:gap-x-0.5 md:px-3 md:py-0 md:text-[14.5px]">
              {children}
            </nav>
          </div>
        </>
      )}
    </header>
  );
}