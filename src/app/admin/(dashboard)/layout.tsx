import { AdminShell } from "@/components/layout/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/admin/login");
  }
  const profile = await requireAdmin();
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("mm_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return (
    <AdminShell profile={profile} settings={settings}>
      {children}
    </AdminShell>
  );
}
