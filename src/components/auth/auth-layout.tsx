import { Logo } from "@/components/brand/logo";

export function AuthLayout({
  title,
  subtitle,
  children,
  admin,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  admin?: boolean;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-[var(--mm-navy)] p-10 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(196,163,90,0.25),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.06),transparent_40%)]" />
        <div className="relative z-10">
          <Logo light href="/" />
        </div>
        <div className="relative z-10 mt-auto max-w-md pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--mm-gold)]">
            {admin ? "Administrator access" : "Customer portal"}
          </p>
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight">
            Professional tyre inventory for MeloMax Ventures.
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Track stock, manage categories and serve customers with a clean,
            business-ready catalogue priced in Ghana Cedis.
          </p>
        </div>
      </aside>
      <main className="flex items-center justify-center bg-[var(--mm-paper)] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
          <div className="mb-6 lg:hidden">
            <Logo href="/" />
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--mm-navy)]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
