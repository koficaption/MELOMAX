"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Eye, Pencil, Plus, Trash2, Upload, Download } from "lucide-react";
import { toast } from "sonner";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { SearchBar } from "@/components/ui/search-bar";
import { Table, THead, Th, Td } from "@/components/ui/table";
import {
  TyreForm,
  emptyTyreForm,
  tyreToForm,
  type TyreFormValues,
} from "@/components/tyres/tyre-form";
import { downloadCsv, parseTyreCsv, toTyreCsv } from "@/lib/csv";
import { toUserMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Tyre } from "@/types/database";
import { useAdminInventory } from "@/components/admin/use-admin-inventory";

export default function AdminTyresPage() {
  const {
    tyres,
    categories,
    settings,
    loading,
    error,
    reload,
  } = useAdminInventory();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [sort, setSort] = useState("newest");
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<"create" | Tyre | null>(null);
  const [viewing, setViewing] = useState<Tyre | null>(null);
  const [deleting, setDeleting] = useState<Tyre | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const next = tyres.filter((tyre) => {
      const matchesQuery =
        !q ||
        tyre.name.toLowerCase().includes(q) ||
        tyre.brand.toLowerCase().includes(q) ||
        tyre.size.toLowerCase().includes(q);
      const matchesCategory =
        categoryId === "all" || String(tyre.category_id) === categoryId;
      const matchesAvailability =
        availability === "all" ||
        (availability === "in_stock" && tyre.status === "in_stock") ||
        (availability === "low_stock" && tyre.status === "low_stock") ||
        (availability === "out_of_stock" && tyre.status === "out_of_stock") ||
        (availability === "available" && tyre.stock_quantity > 0);
      return matchesQuery && matchesCategory && matchesAvailability;
    });

    next.sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      if (sort === "stock") return b.stock_quantity - a.stock_quantity;
      return +new Date(b.created_at) - +new Date(a.created_at);
    });
    return next;
  }, [tyres, query, categoryId, availability, sort]);

  async function saveTyre(values: TyreFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: values.name.trim(),
        brand: values.brand.trim(),
        model: values.model.trim() || null,
        size: values.size.trim(),
        category_id: Number(values.category_id),
        price: Number(values.price),
        stock_quantity: Number(values.stock_quantity),
        description: values.description.trim() || null,
        image_url: values.image_url.trim() || null,
        is_sample: false,
      };
      if (editor && editor !== "create") {
        const { error: updateError } = await supabase
          .from("mm_tyres")
          .update(payload)
          .eq("id", editor.id);
        if (updateError) throw updateError;
        toast.success("Tyre updated.");
      } else {
        const { error: insertError } = await supabase.from("mm_tyres").insert(payload);
        if (insertError) throw insertError;
        toast.success("Tyre added.");
      }
      setEditor(null);
      await reload();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to save this tyre. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("mm_tyres")
        .delete()
        .eq("id", deleting.id);
      if (deleteError) throw deleteError;
      toast.success("Tyre deleted.");
      setDeleting(null);
      await reload();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to delete this tyre."));
    } finally {
      setSaving(false);
    }
  }

  async function importCsv(file: File) {
    const text = await file.text();
    const { rows, errors } = parseTyreCsv(text);
    if (errors.length) {
      toast.error(errors[0]);
      return;
    }
    if (!rows.length) {
      toast.error("No tyre rows found in this CSV.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = rows.map((row) => {
        const category = categories.find(
          (item) => item.name.toLowerCase() === row.category.toLowerCase(),
        );
        if (!category) {
          throw new Error(
            `Category "${row.category}" was not found. Add it under Categories first.`,
          );
        }
        return {
          name: row.name,
          brand: row.brand,
          model: row.model || null,
          size: row.size,
          category_id: category.id,
          price: row.price,
          stock_quantity: row.stock_quantity,
          description: row.description || null,
          is_sample: false,
        };
      });
      const { error: insertError } = await supabase.from("mm_tyres").insert(payload);
      if (insertError) throw insertError;
      toast.success(`Imported ${payload.length} tyre(s).`);
      await reload();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to import tyres from CSV."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading tyres..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Tyres management"
        description="Add, edit and organise stock from the dashboard. Sample rows are labelled so they can be replaced with live inventory."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importCsv(file);
                event.target.value = "";
              }}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()} loading={saving}>
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv("melomax-tyres.csv", toTyreCsv(filtered))
              }
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={() => setEditor("create")}>
              <Plus className="h-4 w-4" />
              Add Tyre
            </Button>
          </>
        }
      />

      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:grid-cols-4">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search name, size or brand"
        />
        <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select value={availability} onChange={(e) => setAvailability(e.target.value)}>
          <option value="all">All availability</option>
          <option value="available">Available</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Sort by newest</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="stock">Sort by stock</option>
        </Select>
      </div>

      {!tyres.length ? (
        <EmptyState
          title="No tyres available yet."
          description="Add your first live tyre from the dashboard. You do not need to change any source code."
          action={
            <Button onClick={() => setEditor("create")}>+ Add First Tyre</Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <THead>
              <tr>
                <Th>Tyre</Th>
                <Th>Size</Th>
                <Th>Category</Th>
                <Th>Brand</Th>
                <Th>Price</Th>
                <Th>Stock</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </THead>
            <tbody>
              {filtered.map((tyre) => (
                <tr key={tyre.id} className="hover:bg-slate-50/80">
                  <Td label="Tyre">
                    <div className="font-medium text-slate-800">
                      {tyre.name} {tyre.is_sample ? <SampleBadge /> : null}
                    </div>
                  </Td>
                  <Td label="Size">{tyre.size}</Td>
                  <Td label="Category">{tyre.category?.name ?? "—"}</Td>
                  <Td label="Brand">{tyre.brand}</Td>
                  <Td label="Price">
                    {formatPrice(tyre.price, settings?.currency ?? "GHS")}
                  </Td>
                  <Td label="Stock">{tyre.stock_quantity}</Td>
                  <Td label="Status">
                    <StatusBadge status={tyre.status} />
                  </Td>
                  <Td label="Actions">
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setViewing(tyre)}>
                        <Eye className="h-4 w-4" />
                        View
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditor(tyre)}>
                        <Pencil className="h-4 w-4" />
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(tyre)}>
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!filtered.length ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No tyres match the current search and filters.
            </p>
          ) : null}
        </Card>
      )}

      <p className="text-xs text-slate-500">
        CSV template:{" "}
        <Link href="/templates/tyres-import-template.csv" className="underline">
          tyres-import-template.csv
        </Link>
      </p>

      <Modal
        open={Boolean(editor)}
        title={editor === "create" ? "Add tyre" : "Edit tyre"}
        description="Inventory changes are saved to the database immediately. Category is selected from the list."
        onClose={() => setEditor(null)}
        className="max-w-3xl"
      >
        {editor ? (
          <TyreForm
            key={editor === "create" ? "create" : editor.id}
            categories={categories}
            initial={editor === "create" ? emptyTyreForm() : tyreToForm(editor)}
            submitLabel={editor === "create" ? "Save tyre" : "Update tyre"}
            saving={saving}
            onSubmit={saveTyre}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewing)}
        title={viewing?.name ?? "Tyre details"}
        onClose={() => setViewing(null)}
      >
        {viewing ? (
          <dl className="space-y-2 text-sm">
            {[
              ["Brand", viewing.brand],
              ["Model", viewing.model || "—"],
              ["Size", viewing.size],
              ["Category", viewing.category?.name ?? "—"],
              ["Price", formatPrice(viewing.price, settings?.currency ?? "GHS")],
              ["Stock", String(viewing.stock_quantity)],
              ["Added", new Date(viewing.created_at).toLocaleString("en-GB")],
              ["Updated", new Date(viewing.updated_at).toLocaleString("en-GB")],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-slate-500">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
            <p className="pt-2 text-slate-600">
              {viewing.description || "No description provided."}
            </p>
          </dl>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete tyre"
        message="Are you sure you want to delete this tyre? This removes it from the live catalogue."
        loading={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
