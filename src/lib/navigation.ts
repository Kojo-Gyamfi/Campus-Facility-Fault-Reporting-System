// Where each role lands and which links it sees. Pure, so it can be unit tested.

import type { Role } from "./types";

export const HOME_PATH: Record<Role, string> = {
  student: "/reports",
  technician: "/jobs",
  admin: "/admin",
};

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: Record<Role, NavLink[]> = {
  student: [
    { href: "/reports", label: "My reports" },
    { href: "/reports/new", label: "Report a fault" },
  ],
  technician: [{ href: "/jobs", label: "My jobs" }],
  admin: [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/summary", label: "Summary" },
  ],
};

/** Pages a signed-out visitor may open. */
export const PUBLIC_PATHS = ["/login", "/register", "/reset-password"] as const;

/**
 * Returns `next` only if it is a path inside this app (for redirects after sign-in),
 * otherwise null. Blocks absolute URLs, protocol-relative URLs and back-slash tricks.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  if (/\p{Cc}/u.test(next)) return null;

  // Resolve it the way the browser will ("/.//x" becomes "//x"), then check the result.
  const base = "http://app.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return null;
  }
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  const page = url.pathname.replace(/\/+$/, "") || "/";
  if ((PUBLIC_PATHS as readonly string[]).includes(page)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** True when `pathname` is the link's page or a page inside it (but "/admin" only matches exactly). */
export function isActiveLink(href: string, pathname: string): boolean {
  if (href === pathname) return true;
  const exactOnly = ["/admin", "/reports"];
  if (exactOnly.includes(href)) {
    // "/reports/abc" (a report page) still highlights "My reports", but "/reports/new" does not.
    return href === "/reports" && pathname.startsWith("/reports/") && pathname !== "/reports/new";
  }
  return pathname.startsWith(`${href}/`);
}
