"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validations";
import { PageLoader } from "@/components/ui/spinner";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (error) throw error;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from("mm_profiles")
        .select("role, status")
        .eq("id", user?.id ?? "")
        .maybeSingle();

      if (profile?.status === "disabled") {
        await supabase.auth.signOut();
        throw new Error("This account has been disabled.");
      }
      if (profile?.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("This account does not have administrator access.");
      }

      router.push(searchParams.get("next") || "/admin");
      router.refresh();
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to sign in. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      admin
      title="Administrator login"
      subtitle="Sign in to manage MeloMax Ventures inventory."
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Email or username">
          <Input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@melomaxventures.com"
            required
          />
        </Field>
        <Field label="Password">
          <PasswordInput
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>
          Sign in to admin
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Customer?{" "}
        <Link href="/login" className="font-semibold text-[var(--mm-navy)]">
          Go to customer login
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading..." />}>
      <AdminLoginForm />
    </Suspense>
  );
}
