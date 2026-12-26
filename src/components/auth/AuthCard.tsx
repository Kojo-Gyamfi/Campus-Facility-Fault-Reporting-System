// Shared frame for the sign-in, register and reset-password pages: a centred heading
// above a card. Works as a Server Component, so pages can render it around client forms.

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Card } from "@/components/ui/Card";

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <header className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-2 text-sm text-slate-600">{description}</p>}
      </header>
      <Card>{children}</Card>
    </div>
  );
}

/** A text link with a 44 px tap target, for "Forgot your password?" and similar. */
export function AuthLink({ className = "", ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={
        "inline-flex min-h-11 items-center rounded-sm font-semibold text-blue-700 underline-offset-2 " +
        "hover:text-blue-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 " +
        `focus-visible:outline-blue-600 ${className}`
      }
      {...rest}
    />
  );
}
