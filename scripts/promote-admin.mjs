import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.argv[2];

if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

if (!email) {
  console.error("Usage: node scripts/promote-admin.mjs admin@example.com");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: users, error: listError } = await supabase
  .from("mm_profiles")
  .select("id, email, role")
  .ilike("email", email)
  .limit(1);

if (listError) {
  console.error(listError.message);
  process.exit(1);
}

const user = users?.[0];
if (!user) {
  console.error("No public.users row found for that email. Register the account first.");
  process.exit(1);
}

const { error: updateError } = await supabase
  .from("mm_profiles")
  .update({ role: "admin", status: "active" })
  .eq("id", user.id);

if (updateError) {
  console.error(updateError.message);
  process.exit(1);
}

const { error: authError } = await supabase.auth.admin.updateUserById(user.id, {
  app_metadata: { role: "admin" },
});

if (authError) {
  console.error(authError.message);
  process.exit(1);
}

console.log(`Promoted ${email} to admin.`);
