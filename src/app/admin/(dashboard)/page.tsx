"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CircleDot,
  Tags,
  Users,
  Warehouse,
  AlertTriangle,
  PackageCheck,
  PackageX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { formatDate, formatPrice } from "@/lib/format";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Settings, Tyre } from "@/types/database";

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState({
    totalTyres: 0,
    available: 0,
    outOfStock: 0,
    categories: 0,
    users: 0,
  });
  const [recent, setRecent] = useState<Tyre[]>([]);
  const [updated, setUpdated] = useState<Tyre[]>([]);
  const [lowStock, setLowStock] = useState<Tyre[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    const supabase = createClient();
    Promise.all([
      supabase.from("mm_tyres").select("*"),
      supabase.from("mm_categories").select("id", { count: "exact", head: true }),
      supabase.from("mm_profiles").select("id", { count: "exact", head: true }),
      supabase.from("mm_settings").select("*").eq("id", 1).maybeSingle(),
    ])
      .then(([tyreRes, catRes, userRes, settingsRes]) => {
        if (tyreRes.error) throw tyreRes.error;
        const tyres = tyreRes.data ?? [];
        setStats({
          totalTyres: tyres.length,
          available: tyres.filter((t) => t.stock_quantity > 0).length,
          outOfStock: tyres.filter((t) => t.stock_quantity <= 0).length,
          categories: catRes.count ?? 0,
          users: userRes.count ?? 0,
        });
        setRecent(
          [...tyres]
            .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
            .slice(0, 5),
        );
        setUpdated(
          [...tyres]
            .sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
            .slice(0, 5),
        );
        setLowStock(tyres.filter((t) => t.status === "low_stock").slice(0, 5));
        setSettings(settingsRes.data);
      })
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load dashboard statistics.")),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader label="Loading dashboard statistics..." />;

  const currency = settings?.currency ?? "GHS";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Admin dashboard"
        description="A live snapshot of MeloMax Ventures inventory, customers and stock risk."
        actions={
          <>
            <Link href="/admin/tyres">
              <Button>Add New Tyre</Button>
            </Link>
            <Link href="/admin/inventory">
              <Button variant="outline">Manage inventory</Button>
            </Link>
          </>
        }
      />

      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total Tyres" value={stats.totalTyres} icon={<CircleDot className="h-5 w-5" />} />
        <StatCard label="Available Tyres" value={stats.available} icon={<PackageCheck className="h-5 w-5" />} />
        <StatCard label="Out-of-Stock Tyres" value={stats.outOfStock} icon={<PackageX className="h-5 w-5" />} />
        <StatCard label="Total Categories" value={stats.categories} icon={<Tags className="h-5 w-5" />} />
        <StatCard label="Registered Users" value={stats.users} icon={<Users className="h-5 w-5" />} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/tyres"><Button variant="secondary">Manage Tyres</Button></Link>
        <Link href="/admin/categories"><Button variant="outline">Manage Categories</Button></Link>
        <Link href="/admin/users"><Button variant="outline">Manage Users</Button></Link>
        <Link href="/admin/inventory"><Button variant="outline"><Warehouse className="h-4 w-4" />Inventory</Button></Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Recently added tyres" />
          <TyreMiniList tyres={recent} currency={currency} />
        </Card>
        <Card>
          <CardHeader title="Recently updated tyres" />
          <TyreMiniList tyres={updated} currency={currency} />
        </Card>
        <Card>
          <CardHeader
            title="Low-stock tyres"
            action={<AlertTriangle className="h-4 w-4 text-amber-500" />}
          />
          <TyreMiniList tyres={lowStock} currency={currency} empty="No low-stock tyres right now." />
        </Card>
      </div>
    </div>
  );
}

function TyreMiniList({
  tyres,
  currency,
  empty = "No tyres available yet.",
}: {
  tyres: Tyre[];
  currency: string;
  empty?: string;
}) {
  if (!tyres.length) {
    return <p className="px-5 py-8 text-sm text-slate-500">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {tyres.map((tyre) => (
        <li key={`${tyre.id}-${tyre.updated_at}`} className="flex items-center justify-between gap-3 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-800">
              {tyre.name} {tyre.is_sample ? <SampleBadge /> : null}
            </p>
            <p className="text-xs text-slate-500">
              {tyre.size} · {formatPrice(tyre.price, currency)} · {formatDate(tyre.updated_at)}
            </p>
          </div>
          <StatusBadge status={tyre.status} />
        </li>
      ))}
    </ul>
  );
}
