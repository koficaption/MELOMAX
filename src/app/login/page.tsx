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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const disabled = searchParams.get("error") === "disabled";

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
        throw new Error("This account has been disabled. Please contact MeloMax Ventures.");
      }

      const next = searchParams.get("next");
      if (profile?.role === "admin") {
        router.push(next?.startsWith("/admin") ? next : "/admin");
      } else {
        router.push(next && !next.startsWith("/admin") ? next : "/catalogue");
      }
      router.refresh();
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to sign in. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Customer sign in"
      subtitle="Access the MeloMax Ventures tyre catalogue."
    >
      {disabled ? (
        <p className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          This account has been disabled. Please contact MeloMax Ventures.
        </p>
      ) : null}
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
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
          Sign in
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        New customer?{" "}
        <Link href="/register" className="font-semibold text-[var(--mm-navy)]">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-slate-500">
        Administrator?{" "}
        <Link href="/admin/login" className="font-semibold text-[var(--mm-navy)]">
          Admin login
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading..." />}>
      <LoginForm />
    </Suspense>
  );
}
