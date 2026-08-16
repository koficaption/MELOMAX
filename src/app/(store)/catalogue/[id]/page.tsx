"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/spinner";
import { TyrePlaceholder } from "@/components/tyres/tyre-card";
import { formatPrice } from "@/lib/format";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Settings, Tyre } from "@/types/database";

export default function TyreDetailsPage() {
  const params = useParams<{ id: string }>();
  const [tyre, setTyre] = useState<Tyre | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      setError("Supabase is not configured yet.");
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase
        .from("mm_tyres")
        .select("*, category:mm_categories(*)")
        .eq("id", Number(params.id))
        .maybeSingle(),
      supabase.from("mm_settings").select("*").eq("id", 1).maybeSingle(),
    ])
      .then(([tyreRes, settingsRes]) => {
        if (tyreRes.error) throw tyreRes.error;
        setTyre(tyreRes.data);
        setSettings(settingsRes.data);
      })
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load this tyre. Please try again.")),
      )
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <PageLoader label="Loading tyre details..." />;

  if (error || !tyre) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-slate-600">{error || "This tyre could not be found."}</p>
        <Link href="/catalogue" className="mt-4 inline-block">
          <Button variant="outline">Back to catalogue</Button>
        </Link>
      </div>
    );
  }

  const currency = settings?.currency ?? "GHS";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        href="/catalogue"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[var(--mm-navy)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to catalogue
      </Link>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          {tyre.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tyre.image_url} alt={tyre.name} className="h-full w-full object-cover" />
          ) : (
            <TyrePlaceholder className="min-h-[360px]" />
          )}
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={tyre.status} />
            {tyre.is_sample ? <SampleBadge /> : null}
          </div>
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--mm-navy)]">
            {tyre.name}
          </h1>
          <p className="mt-2 text-2xl font-semibold text-[var(--mm-navy)]">
            {formatPrice(tyre.price, currency)}
          </p>
          {tyre.stock_quantity <= 0 ? (
            <p className="mt-3 text-sm font-medium text-rose-700">
              This tyre is already out of stock.
            </p>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              {tyre.stock_quantity} unit{tyre.stock_quantity === 1 ? "" : "s"} available
            </p>
          )}
          <dl className="mt-6 divide-y divide-slate-100 text-sm">
            {[
              ["Brand", tyre.brand],
              ["Model", tyre.model || "—"],
              ["Size", tyre.size],
              ["Category", tyre.category?.name ?? "—"],
              ["Availability", tyre.stock_quantity > 0 ? "In stock" : "Out of stock"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-slate-500">{label}</dt>
                <dd className="font-medium text-slate-800">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <h2 className="font-semibold text-[var(--mm-navy)]">Description</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {tyre.description || "No additional description has been added for this tyre."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
