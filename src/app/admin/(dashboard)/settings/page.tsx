"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { settingsSchema } from "@/lib/validations";
import type { Settings } from "@/types/database";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    void (async () => {
      const { data, error } = await supabase
        .from("mm_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) toast.error(toUserMessage(error, "Unable to load settings."));
      setSettings(data);
      setLoading(false);
    })();
  }, []);

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      const supabase = createClient();
      const path = `logo-${Date.now()}-${file.name}`;
      const { error } = await supabase.storage
        .from("company-assets")
        .upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("company-assets").getPublicUrl(path);
      setSettings((current) =>
        current ? { ...current, company_logo_url: data.publicUrl } : current,
      );
      toast.success("Logo uploaded.");
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to upload logo."));
    } finally {
      setUploading(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    const parsed = settingsSchema.safeParse(settings);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("mm_settings")
        .update({
          company_name: parsed.data.company_name,
          company_logo_url: parsed.data.company_logo_url || null,
          contact_email: parsed.data.contact_email || null,
          contact_phone: parsed.data.contact_phone || null,
          contact_address: parsed.data.contact_address || null,
          currency: parsed.data.currency,
          low_stock_threshold: parsed.data.low_stock_threshold,
        })
        .eq("id", 1);
      if (error) throw error;
      toast.success("Settings saved.");
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to save settings."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading settings..." />;
  if (!settings) return <p>Unable to load settings.</p>;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Company identity, contact details, currency and the low-stock warning level."
      />
      <Card className="p-6">
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
          <Field label="Company name">
            <Input
              value={settings.company_name}
              onChange={(e) =>
                setSettings({ ...settings, company_name: e.target.value })
              }
            />
          </Field>
          <Field label="Currency">
            <Input
              value={settings.currency}
              onChange={(e) =>
                setSettings({ ...settings, currency: e.target.value.toUpperCase() })
              }
            />
          </Field>
          <Field label="Contact email">
            <Input
              type="email"
              value={settings.contact_email ?? ""}
              onChange={(e) =>
                setSettings({ ...settings, contact_email: e.target.value })
              }
            />
          </Field>
          <Field label="Contact phone">
            <Input
              value={settings.contact_phone ?? ""}
              onChange={(e) =>
                setSettings({ ...settings, contact_phone: e.target.value })
              }
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Address">
              <Textarea
                value={settings.contact_address ?? ""}
                onChange={(e) =>
                  setSettings({ ...settings, contact_address: e.target.value })
                }
              />
            </Field>
          </div>
          <Field label="Low-stock threshold">
            <Input
              type="number"
              min="0"
              value={settings.low_stock_threshold}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  low_stock_threshold: Number(e.target.value),
                })
              }
            />
          </Field>
          <Field label="Logo URL">
            <Input
              value={settings.company_logo_url ?? ""}
              onChange={(e) =>
                setSettings({ ...settings, company_logo_url: e.target.value })
              }
            />
          </Field>
          <div className="sm:col-span-2">
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadLogo(file);
              }}
            />
            {uploading ? (
              <p className="mt-1 text-xs text-slate-500">Uploading logo...</p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" loading={saving}>
              Save settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
