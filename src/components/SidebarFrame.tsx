"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function SidebarFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <aside
      className="on-dark no-print z-30 bg-nav text-white max-md:sticky max-md:top-0 md:flex md:w-[260px] md:flex-none md:flex-col md:gap-5 md:px-4 md:py-6"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <div className="grid grid-cols-[44px_1fr_44px] items-center gap-1 border-b-4 border-gold px-2 py-2 md:flex md:gap-3 md:border-0 md:p-0 md:px-2">
        <img src="/logo-emblem.png" alt="" width={40} height={40} className="h-10 w-10 flex-none justify-self-center" />
        <Link href="/" className="flex min-w-0 flex-col text-center text-white no-underline hover:text-white md:text-left">
          <span className="text-[17px] font-semibold leading-tight">{title}</span>
          <span className="text-[12.5px] text-nav-dim">{subtitle}</span>
        </Link>
        <button
          ref={button}
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="workspace-menu"
          onClick={() => setOpen((o) => !o)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-nav-active md:hidden"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      <div
        id="workspace-menu"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className={`${open ? "flex" : "hidden"} flex-col gap-5 bg-nav p-4 shadow-lg max-md:absolute max-md:inset-x-0 max-md:top-full max-md:max-h-[80vh] max-md:overflow-y-auto max-md:border-t max-md:border-white/15 md:flex md:flex-1 md:bg-transparent md:p-0 md:shadow-none`}
      >
        {children}
      </div>
    </aside>
  );
}