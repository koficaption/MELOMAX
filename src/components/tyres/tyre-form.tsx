"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { tyreSchema } from "@/lib/validations";
import type { Category, Tyre } from "@/types/database";

export type TyreFormValues = {
  name: string;
  brand: string;
  model: string;
  size: string;
  category_id: string;
  price: string;
  stock_quantity: string;
  description: string;
  image_url: string;
};

export function emptyTyreForm(): TyreFormValues {
  return {
    name: "",
    brand: "",
    model: "",
    size: "",
    category_id: "",
    price: "",
    stock_quantity: "0",
    description: "",
    image_url: "",
  };
}

export function tyreToForm(tyre: Tyre): TyreFormValues {
  return {
    name: tyre.name,
    brand: tyre.brand,
    model: tyre.model ?? "",
    size: tyre.size,
    category_id: String(tyre.category_id),
    price: String(tyre.price),
    stock_quantity: String(tyre.stock_quantity),
    description: tyre.description ?? "",
    image_url: tyre.image_url ?? "",
  };
}

export function TyreForm({
  categories,
  initial,
  submitLabel,
  onSubmit,
  saving,
}: {
  categories: Category[];
  initial: TyreFormValues;
  submitLabel: string;
  saving?: boolean;
  onSubmit: (values: TyreFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  function update<K extends keyof TyreFormValues>(key: K, value: TyreFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("tyre-images")
        .upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("tyre-images").getPublicUrl(path);
      update("image_url", data.publicUrl);
      toast.success("Image uploaded.");
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to upload image. Please try again."));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = tyreSchema.safeParse({
      ...values,
      category_id: values.category_id,
      price: values.price,
      stock_quantity: values.stock_quantity,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0])] = issue.message;
      }
      setErrors(next);
      toast.error(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setErrors({});
    await onSubmit(values);
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tyre name" error={errors.name}>
          <Input
            value={values.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="e.g. Touring Comfort 16"
          />
        </Field>
        <Field label="Brand" error={errors.brand}>
          <Input
            value={values.brand}
            onChange={(e) => update("brand", e.target.value)}
            placeholder="e.g. MeloMax"
          />
        </Field>
        <Field label="Model" error={errors.model}>
          <Input
            value={values.model}
            onChange={(e) => update("model", e.target.value)}
            placeholder="e.g. SportGrip"
          />
        </Field>
        <Field label="Tyre size" error={errors.size}>
          <Input
            value={values.size}
            onChange={(e) => update("size", e.target.value)}
            placeholder="e.g. 205/55 R16"
          />
        </Field>
        <Field label="Category" error={errors.category_id}>
          <Select
            value={values.category_id}
            onChange={(e) => update("category_id", e.target.value)}
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Price (GHS)" error={errors.price} hint="Use Ghana Cedis. Example: 850.00">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={values.price}
            onChange={(e) => update("price", e.target.value)}
            placeholder="850.00"
          />
        </Field>
        <Field label="Stock quantity" error={errors.stock_quantity}>
          <Input
            type="number"
            min="0"
            step="1"
            value={values.stock_quantity}
            onChange={(e) => update("stock_quantity", e.target.value)}
          />
        </Field>
        <Field label="Image URL" error={errors.image_url}>
          <Input
            value={values.image_url}
            onChange={(e) => update("image_url", e.target.value)}
            placeholder="https://... or upload a file"
          />
        </Field>
      </div>
      <div>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadImage(file);
          }}
        />
        {uploading ? (
          <p className="mt-1 text-xs text-slate-500">Uploading image...</p>
        ) : null}
      </div>
      <Field label="Description" error={errors.description}>
        <Textarea
          value={values.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="Fitment notes, construction, or selling points"
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
