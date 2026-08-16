"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/badge";
import { Table, THead, Th, Td } from "@/components/ui/table";
import { useAdminInventory } from "@/components/admin/use-admin-inventory";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Tyre } from "@/types/database";

export default function AdminInventoryPage() {
  const { tyres, loading, error, reload } = useAdminInventory();
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tyres.filter(
      (tyre) =>
        !q ||
        tyre.name.toLowerCase().includes(q) ||
        tyre.size.toLowerCase().includes(q) ||
        tyre.brand.toLowerCase().includes(q),
    );
  }, [tyres, query]);

  async function saveStock(tyre: Tyre, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 0) {
      toast.error("Please enter a valid stock quantity.");
      return;
    }
    setSavingId(tyre.id);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("mm_tyres")
        .update({ stock_quantity: quantity })
        .eq("id", tyre.id);
      if (updateError) throw updateError;
      toast.success("Stock updated.");
      await reload();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to update stock."));
    } finally {
      setSavingId(null);
    }
  }

  async function markStatus(tyre: Tyre, mode: "available" | "out") {
    const quantity = mode === "out" ? 0 : Math.max(tyre.stock_quantity, 1);
    if (mode === "available" && tyre.stock_quantity <= 0) {
      await saveStock(tyre, 1);
      return;
    }
    await saveStock(tyre, quantity);
  }

  if (loading) return <PageLoader label="Loading inventory..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Warehouse"
        title="Inventory"
        description="Adjust quantities and availability. Status updates automatically from stock and the low-stock threshold."
      />
      <SearchBar value={query} onChange={setQuery} placeholder="Search inventory" />
      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}
      <Card className="overflow-hidden">
        <Table>
          <THead>
            <tr>
              <Th>Tyre</Th>
              <Th>Size</Th>
              <Th>Stock</Th>
              <Th>Status</Th>
              <Th>Update</Th>
            </tr>
          </THead>
          <tbody>
            {filtered.map((tyre) => (
              <tr key={tyre.id}>
                <Td label="Tyre" className="font-medium">
                  {tyre.name}
                </Td>
                <Td label="Size">{tyre.size}</Td>
                <Td label="Stock">
                  <Input
                    type="number"
                    min="0"
                    className="w-24"
                    value={drafts[tyre.id] ?? String(tyre.stock_quantity)}
                    onChange={(e) =>
                      setDrafts((current) => ({
                        ...current,
                        [tyre.id]: e.target.value,
                      }))
                    }
                  />
                </Td>
                <Td label="Status">
                  <StatusBadge status={tyre.status} />
                </Td>
                <Td label="Update">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      loading={savingId === tyre.id}
                      onClick={() =>
                        void saveStock(
                          tyre,
                          Number(drafts[tyre.id] ?? tyre.stock_quantity),
                        )
                      }
                    >
                      Save qty
                    </Button>
                    <Select
                      className="w-40"
                      defaultValue=""
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value === "available") void markStatus(tyre, "available");
                        if (value === "out") void markStatus(tyre, "out");
                        event.target.value = "";
                      }}
                    >
                      <option value="">Mark status</option>
                      <option value="available">Mark available</option>
                      <option value="out">Mark out of stock</option>
                    </Select>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
