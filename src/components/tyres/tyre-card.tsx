import Link from "next/link";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import type { Tyre } from "@/types/database";

export function TyrePlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={`grid place-items-center bg-[radial-gradient(circle_at_center,#1f2937,#0b1f33)] ${className ?? ""}`}
    >
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-[var(--mm-gold)]">
        <circle cx="60" cy="60" r="42" fill="none" stroke="currentColor" strokeWidth="12" />
        <circle cx="60" cy="60" r="16" fill="none" stroke="currentColor" strokeWidth="6" />
      </svg>
    </div>
  );
}

export function TyreCard({
  tyre,
  currency,
  href,
}: {
  tyre: Tyre;
  currency: string;
  href: string;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        {tyre.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={tyre.image_url}
            alt={tyre.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <TyrePlaceholder className="h-full" />
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <StatusBadge status={tyre.status} />
          {tyre.is_sample ? <SampleBadge /> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--mm-navy)]">
          {tyre.name}
        </h3>
        <dl className="mt-3 space-y-1 text-sm text-slate-600">
          <div className="flex justify-between gap-3">
            <dt>Brand</dt>
            <dd className="font-medium text-slate-800">{tyre.brand}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Size</dt>
            <dd className="font-medium text-slate-800">{tyre.size}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Category</dt>
            <dd className="font-medium text-slate-800">
              {tyre.category?.name ?? "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3 pt-2">
            <dt>Price</dt>
            <dd className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--mm-navy)]">
              {formatPrice(tyre.price, currency)}
            </dd>
          </div>
        </dl>
        <div className="mt-5">
          <Link href={href}>
            <Button variant="secondary" className="w-full">
              View Details
            </Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
