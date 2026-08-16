import Link from "next/link";
import { Card } from "@/components/ui/card";

export function SetupBanner() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Card className="border-amber-200 bg-amber-50 p-5">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-amber-950">
          Connect Supabase to activate MeloMax Ventures
        </h2>
        <p className="mt-2 text-sm text-amber-900">
          Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{" "}
          <code>.env.local</code>, then run the SQL migration in{" "}
          <code>supabase/migrations</code>. See the README for first-admin setup.
        </p>
        <p className="mt-3 text-sm">
          <Link href="/admin/login" className="font-semibold underline">
            Admin login
          </Link>
          {" · "}
          <Link href="/register" className="font-semibold underline">
            Customer registration
          </Link>
        </p>
      </Card>
    </div>
  );
}
