import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({
  collapsed,
  light,
  href = "/",
  companyName = "MeloMax Ventures",
  logoUrl,
}: {
  collapsed?: boolean;
  light?: boolean;
  href?: string;
  companyName?: string;
  logoUrl?: string | null;
}) {
  return (
    <Link href={href} className="flex items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={companyName}
          className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/10"
        />
      ) : (
        <span
          className={cn(
            "relative grid h-10 w-10 place-items-center rounded-xl bg-[var(--mm-gold)] text-[var(--mm-navy)] shadow-inner",
            light && "ring-1 ring-white/10",
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 48 48" className="h-8 w-8">
            <circle
              cx="24"
              cy="24"
              r="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
            />
            <circle
              cx="24"
              cy="24"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            />
            {Array.from({ length: 8 }).map((_, index) => {
              const angle = (index * Math.PI) / 4;
              const x1 = 24 + Math.cos(angle) * 8.5;
              const y1 = 24 + Math.sin(angle) * 8.5;
              const x2 = 24 + Math.cos(angle) * 17;
              const y2 = 24 + Math.sin(angle) * 17;
              return (
                <line
                  key={index}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="currentColor"
                  strokeWidth="2.4"
                />
              );
            })}
          </svg>
        </span>
      )}
      {!collapsed ? (
        <span className="min-w-0">
          <span
            className={cn(
              "block truncate font-[family-name:var(--font-display)] text-base font-semibold leading-tight",
              light ? "text-white" : "text-[var(--mm-navy)]",
            )}
          >
            {companyName}
          </span>
          <span
            className={cn(
              "block text-[11px] font-medium uppercase tracking-[0.18em]",
              light ? "text-[var(--mm-gold)]" : "text-slate-500",
            )}
          >
            Tyre Management
          </span>
        </span>
      ) : null}
    </Link>
  );
}
