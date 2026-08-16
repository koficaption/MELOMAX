"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { UserStatusBadge } from "@/components/ui/badge";
import { formatDate, formatPhone } from "@/lib/format";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { accountSchema } from "@/lib/validations";
import type { Profile } from "@/types/database";

export default function AccountPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/login?next=/account");
        return;
      }
      const { data: row, error } = await supabase
        .from("mm_profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      if (error) toast.error(toUserMessage(error, "Unable to load your account."));
      setProfile(row);
      setFullName(row?.full_name ?? "");
      setPhone(row?.phone ?? "");
      setLoading(false);
    });
  }, [router]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = accountSchema.safeParse({ full_name: fullName, phone });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }
    if (!profile) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("mm_profiles")
        .update({ full_name: parsed.data.full_name, phone: parsed.data.phone })
        .eq("id", profile.id);
      if (error) throw error;
      toast.success("Account updated.");
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to update your account."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading account..." />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="My account"
        title="Customer profile"
        description="Update your contact details. Passwords are stored securely and never displayed."
      />
      <Card className="mt-8 p-6">
        <dl className="mb-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium">{profile?.email}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd className="mt-1">
              <UserStatusBadge status={profile?.status ?? "active"} />
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Role</dt>
            <dd className="font-medium capitalize">{profile?.role}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Registered</dt>
            <dd className="font-medium">{formatDate(profile?.created_at)}</dd>
          </div>
        </dl>
        <form className="space-y-4" onSubmit={save}>
          <Field label="Full name">
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <p className="text-xs text-slate-500">
            Phone on file: {formatPhone(profile?.phone)}
          </p>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </form>
      </Card>
    </div>
  );
}
