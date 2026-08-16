"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Category } from "@/types/database";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase.from("mm_categories").select("*").order("name"),
      supabase.from("mm_tyres").select("category_id"),
    ])
      .then(([catRes, tyreRes]) => {
        if (catRes.error) throw catRes.error;
        setCategories(catRes.data ?? []);
        const next: Record<number, number> = {};
        for (const row of tyreRes.data ?? []) {
          next[row.category_id] = (next[row.category_id] ?? 0) + 1;
        }
        setCounts(next);
      })
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load categories. Please try again.")),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader label="Loading categories..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Browse"
        title="Tyre categories"
        description="Choose a vehicle type to jump into matching stock."
      />
      {error ? (
        <p className="mt-8 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}
      {!error && categories.length === 0 ? (
        <EmptyState className="mt-8" title="No categories available yet." />
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/catalogue?category=${category.id}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--mm-navy)]">
                {category.name}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {category.description || "Professional fitment category."}
              </p>
              <p className="mt-4 text-sm font-medium text-[var(--mm-gold-dark)]">
                {counts[category.id] ?? 0} tyre{(counts[category.id] ?? 0) === 1 ? "" : "s"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
