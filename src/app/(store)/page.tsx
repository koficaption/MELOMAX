import Link from "next/link";
import { ArrowRight, ShieldCheck, Warehouse, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { TyreCard } from "@/components/tyres/tyre-card";

export default async function HomePage() {
  const featured = isSupabaseConfigured()
    ? await (async () => {
        const supabase = await createClient();
        const [{ data: tyres }, { data: settings }] = await Promise.all([
          supabase
            .from("mm_tyres")
            .select("*, category:mm_categories(*)")
            .order("created_at", { ascending: false })
            .limit(3),
          supabase.from("mm_settings").select("*").eq("id", 1).maybeSingle(),
        ]);
        return { tyres: tyres ?? [], currency: settings?.currency ?? "GHS" };
      })()
    : { tyres: [], currency: "GHS" };

  return (
    <div>
      <section className="relative overflow-hidden bg-[var(--mm-navy)] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(196,163,90,0.28),transparent_36%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--mm-gold)]">
              MeloMax Ventures
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight sm:text-5xl">
              Tyre stock you can trust, priced clearly in Ghana Cedis.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
              Browse available sizes, check live availability and work with a
              professional inventory team. Administrators manage the catalogue
              from the dashboard — no source-code changes required.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalogue">
                <Button size="lg">
                  View tyre catalogue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button size="lg" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10">
                  Create customer account
                </Button>
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {[
              {
                icon: CircleDot,
                title: "Live catalogue",
                body: "Search by size, brand and category without leaving the page.",
              },
              {
                icon: Warehouse,
                title: "Clear stock status",
                body: "In stock, low stock and out of stock — shown before you enquire.",
              },
              {
                icon: ShieldCheck,
                title: "Role-based access",
                body: "Customers browse. Only administrators change inventory.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <item.icon className="h-5 w-5 text-[var(--mm-gold)]" />
                <h2 className="mt-3 font-semibold">{item.title}</h2>
                <p className="mt-1 text-sm text-slate-300">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--mm-gold-dark)]">
              Featured stock
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--mm-navy)]">
              Recently added tyres
            </h2>
          </div>
          <Link href="/catalogue" className="text-sm font-semibold text-[var(--mm-navy)]">
            View all
          </Link>
        </div>
        {featured.tyres.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.tyres.map((tyre) => (
              <TyreCard
                key={tyre.id}
                tyre={tyre}
                currency={featured.currency}
                href={`/catalogue/${tyre.id}`}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-500">
            No tyres available yet.
          </p>
        )}
      </section>
    </div>
  );
}
