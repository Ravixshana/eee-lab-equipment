"use client";

import { useEffect, type RefObject } from "react";

/**
 * Behaviour shared by the two phone side-menus (public header and staff area):
 *  - closes after moving to another page, on Escape, and when the screen grows to desktop size
 *  - stops the page behind from scrolling while the menu is open
 *  - moves focus into the menu when it opens, and back to the button on Escape
 */
export function useDrawer({
  open,
  setOpen,
  pathname,
  opener,
  firstFocus,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  pathname: string;
  opener: RefObject<HTMLElement | null>;
  firstFocus: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  useEffect(() => {
    if (!open) return;
    firstFocus.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const wide = window.matchMedia("(min-width: 768px)");
    const onResize = () => {
      if (wide.matches) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        opener.current?.focus();
      }
    };
    wide.addEventListener("change", onResize);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      wide.removeEventListener("change", onResize);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen, opener, firstFocus]);
}

/** Classes that turn a menu panel into a slide-in drawer on phones only (below 768px). */
export function drawerClasses(open: boolean): string {
  const base =
    "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-[85vw] max-md:max-w-[320px] max-md:overflow-y-auto max-md:bg-nav max-md:shadow-2xl";
  return open
    ? `${base} max-md:visible max-md:translate-x-0 max-md:[transition:transform_200ms_ease,visibility_0s] motion-reduce:max-md:transition-none`
    : `${base} max-md:invisible max-md:-translate-x-full max-md:[transition:transform_200ms_ease,visibility_0s_linear_200ms] motion-reduce:max-md:transition-none`;
}