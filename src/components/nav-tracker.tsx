"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const CUR = "nav:cur";
const PREV = "nav:prev";

/** Remembers the previous page's path (client navigations too, unlike document.referrer). Mounted once in the root layout. */
export function NavTracker() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      const cur = sessionStorage.getItem(CUR);
      if (cur === null) {
        // first page of this tab: the referrer is the only clue
        const ref = document.referrer ? new URL(document.referrer) : null;
        if (ref?.origin === location.origin) sessionStorage.setItem(PREV, ref.pathname);
      } else if (cur !== pathname) {
        sessionStorage.setItem(PREV, cur);
      }
      sessionStorage.setItem(CUR, pathname);
    } catch {
      /* storage blocked: BackLink just uses its href */
    }
  }, [pathname]);
  return null;
}

/** Path of the page before this one, or null. */
export function previousPath() {
  try {
    return sessionStorage.getItem(PREV);
  } catch {
    return null;
  }
}
