"use client";

// Top navigation: the app name, the links for the user's role, their name and Sign out.
// Wraps onto two rows on narrow screens instead of scrolling sideways.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { NAV_LINKS, isActiveLink } from "@/lib/navigation";
import { ROLE_LABELS } from "@/lib/types";

export function NavBar() {
  const { status, profile, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const links = status === "ready" && profile ? NAV_LINKS[profile.role] : [];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="flex min-h-11 items-center gap-2 font-bold text-slate-900">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-md bg-blue-700 text-sm text-white">
            CF
          </span>
          <span className="text-base">Campus Fault Reporting</span>
        </Link>

        {status === "ready" && profile && (
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-right text-sm leading-tight text-slate-600 sm:block">
              <span className="block font-medium text-slate-900">{profile.name}</span>
              <span className="block text-xs">{ROLE_LABELS[profile.role]}</span>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}

        {links.length > 0 && (
          <nav aria-label="Main" className="w-full sm:order-none sm:w-auto">
            <ul className="flex flex-wrap gap-1">
              {links.map((link) => {
                const active = isActiveLink(link.href, pathname);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center rounded-md px-3 text-sm font-medium ${
                        active ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
