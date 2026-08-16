"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleDot } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { SearchBar } from "@/components/ui/search-bar";
import { Select } from "@/components/ui/field";
import { TyreCard } from "@/components/tyres/tyre-card";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Category, Settings, Tyre } from "@/types/database";

export default function CataloguePage() {
  const [tyres, setTyres] = useState<Tyre[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [size, setSize] = useState("all");
  const [availability, setAvailability] = useState("all");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    if (category) setCategoryId(category);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase
        .from("mm_tyres")
        .select("*, category:mm_categories(*)")
        .order("created_at", { ascending: false }),
      supabase.from("mm_categories").select("*").order("name"),
      supabase.from("mm_settings").select("*").eq("id", 1).maybeSingle(),
    ])
      .then(([tyreRes, catRes, settingsRes]) => {
        if (tyreRes.error) throw tyreRes.error;
        setTyres(tyreRes.data ?? []);
        setCategories(catRes.data ?? []);
        setSettings(settingsRes.data);
      })
      .catch((err) => setError(toUserMessage(err, "Unable to load tyres. Please try again.")))
      .finally(() => setLoading(false));
  }, []);

  const sizes = useMemo(
    () => Array.from(new Set(tyres.map((tyre) => tyre.size))).sort(),
    [tyres],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tyres.filter((tyre) => {
      const matchesQuery =
        !q ||
        tyre.name.toLowerCase().includes(q) ||
        tyre.brand.toLowerCase().includes(q) ||
        tyre.size.toLowerCase().includes(q) ||
        (tyre.model ?? "").toLowerCase().includes(q);
      const matchesCategory =
        categoryId === "all" || String(tyre.category_id) === categoryId;
      const matchesSize = size === "all" || tyre.size === size;
      const matchesAvailability =
        availability === "all" ||
        (availability === "available" && tyre.stock_quantity > 0) ||
        (availability === "out" && tyre.stock_quantity <= 0);
      return matchesQuery && matchesCategory && matchesSize && matchesAvailability;
    });
  }, [tyres, query, categoryId, size, availability]);

  if (loading) return <PageLoader label="Loading tyres..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Catalogue"
        title="Tyre catalogue"
        description="Search available stock by name, size, brand or category. Prices are shown in Ghana Cedis."
      />
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search name, size or brand"
          className="sm:col-span-2 lg:col-span-1"
        />
        <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select value={size} onChange={(e) => setSize(e.target.value)}>
          <option value="all">All sizes</option>
          {sizes.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Select value={availability} onChange={(e) => setAvailability(e.target.value)}>
          <option value="all">All availability</option>
          <option value="available">In stock</option>
          <option value="out">Out of stock</option>
        </Select>
      </div>

      {error ? (
        <p className="mt-8 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {!error && filtered.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<CircleDot className="h-10 w-10" />}
          title="No tyres available yet."
          description="Try another search, or check back after the inventory team adds new stock."
        />
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tyre) => (
            <TyreCard
              key={tyre.id}
              tyre={tyre}
              currency={settings?.currency ?? "GHS"}
              href={`/catalogue/${tyre.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
