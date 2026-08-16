"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { Table, THead, Th, Td } from "@/components/ui/table";
import { toUserMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { categorySchema } from "@/lib/validations";
import type { Category } from "@/types/database";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<null | Partial<Category>>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  async function load() {
    const supabase = createClient();
    const { data, error: loadError } = await supabase
      .from("mm_categories")
      .select("*")
      .order("name");
    if (loadError) throw loadError;
    setCategories(data ?? []);
  }

  useEffect(() => {
    load()
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load categories. Please try again.")),
      )
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    const parsed = categorySchema.safeParse({
      name: editor?.name ?? "",
      description: editor?.description ?? "",
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      if (editor?.id) {
        const { error: updateError } = await supabase
          .from("mm_categories")
          .update(parsed.data)
          .eq("id", editor.id);
        if (updateError) throw updateError;
        toast.success("Category updated.");
      } else {
        const { error: insertError } = await supabase
          .from("mm_categories")
          .insert(parsed.data);
        if (insertError) throw insertError;
        toast.success("Category added.");
      }
      setEditor(null);
      await load();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to save this category."));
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
        .from("mm_categories")
        .delete()
        .eq("id", deleting.id);
      if (deleteError) throw deleteError;
      toast.success("Category deleted.");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(
        toUserMessage(
          err,
          "Unable to delete this category. Remove or reassign its tyres first.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading categories..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalogue"
        title="Categories"
        description="Tyres must belong to a category. These names appear in the Add Tyre dropdown."
        actions={
          <Button onClick={() => setEditor({ name: "", description: "" })}>
            Add category
          </Button>
        }
      />
      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}
      {!categories.length ? (
        <EmptyState
          title="No categories yet."
          action={
            <Button onClick={() => setEditor({ name: "", description: "" })}>
              Add first category
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <THead>
              <tr>
                <Th>Name</Th>
                <Th>Description</Th>
                <Th>Updated</Th>
                <Th>Actions</Th>
              </tr>
            </THead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <Td label="Name" className="font-medium">
                    {category.name}
                  </Td>
                  <Td label="Description">{category.description || "—"}</Td>
                  <Td label="Updated">{formatDate(category.updated_at)}</Td>
                  <Td label="Actions">
                    <div className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditor(category)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(category)}>
                        Delete
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal
        open={Boolean(editor)}
        title={editor?.id ? "Edit category" : "Add category"}
        onClose={() => setEditor(null)}
      >
        <div className="space-y-4">
          <Field label="Name">
            <Input
              value={editor?.name ?? ""}
              onChange={(e) => setEditor({ ...editor, name: e.target.value })}
            />
          </Field>
          <Field label="Description">
            <Textarea
              value={editor?.description ?? ""}
              onChange={(e) =>
                setEditor({ ...editor, description: e.target.value })
              }
            />
          </Field>
          <div className="flex justify-end">
            <Button onClick={() => void save()} loading={saving}>
              Save category
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete category"
        message="Are you sure you want to delete this category? Categories that still have tyres cannot be removed."
        loading={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
