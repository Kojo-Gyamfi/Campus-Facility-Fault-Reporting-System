import type { Metadata, Viewport } from "next";
import { NavBar } from "@/components/NavBar";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Campus Fault Reporting",
    template: "%s · Campus Fault Reporting",
  },
  description:
    "Report broken lights, leaking taps and other facility faults on campus, and follow each repair until it is fixed.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          <NavBar />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>
          <footer className="border-t border-slate-200 bg-white">
            <p className="mx-auto w-full max-w-5xl px-4 py-4 text-xs text-slate-500">
              Campus Facility Fault Reporting System
            </p>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
