import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function getSessionUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getCurrentProfile(): Promise<Profile | null> {
  const { supabase, user } = await getSessionUser();
  if (!user) return null;

  const { data } = await supabase
    .from("mm_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return (data ?? null) as Profile | null;
}

export async function requireUser(nextPath?: string) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  if (profile.status === "disabled") {
    redirect("/login?error=disabled");
  }
  return profile;
}

export async function requireAdmin() {
  const profile = await requireUser("/admin");
  if (profile.role !== "admin") {
    redirect("/catalogue");
  }
  return profile;
}

export async function requireCustomer() {
  const profile = await requireUser();
  if (profile.role === "admin") {
    redirect("/admin");
  }
  return profile;
}
