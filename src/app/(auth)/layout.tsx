// Narrow, centred column shared by the sign-in, register and reset-password pages.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <div className="mx-auto w-full max-w-md sm:pt-4">{children}</div>;
}
