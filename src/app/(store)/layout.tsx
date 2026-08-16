import { UserShell } from "@/components/layout/user-shell";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupBanner } from "@/components/setup-banner";

export const dynamic = "force-dynamic";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <UserShell profile={null} settings={null}>
        <SetupBanner />
        {children}
      </UserShell>
    );
  }

  const supabase = await createClient();
  const profile = await getCurrentProfile();
  const { data: settings } = await supabase
    .from("mm_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return (
    <UserShell profile={profile} settings={settings}>
      {children}
    </UserShell>
  );
}
