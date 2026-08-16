"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validations";

export default function RegisterPage() {
  const router = useRouter();
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            full_name: parsed.data.fullName,
            phone: parsed.data.phone,
          },
        },
      });
      if (error) throw error;

      if (data.session) {
        await supabase
          .from("mm_profiles")
          .update({
            full_name: parsed.data.fullName,
            phone: parsed.data.phone,
          })
          .eq("id", data.user?.id ?? "");
        toast.success("Welcome to MeloMax Ventures.");
        router.push("/catalogue");
        router.refresh();
        return;
      }

      toast.success("Account created. Please confirm your email, then sign in.");
      router.push("/login");
    } catch (error) {
      toast.error(toUserMessage(error, "Unable to create your account. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register to browse MeloMax Ventures tyre stock and prices."
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Full name">
          <Input
            value={values.fullName}
            onChange={(e) => setValues({ ...values, fullName: e.target.value })}
            required
          />
        </Field>
        <Field label="Email">
          <Input
            type="email"
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
            required
          />
        </Field>
        <Field label="Phone number">
          <Input
            value={values.phone}
            onChange={(e) => setValues({ ...values, phone: e.target.value })}
            placeholder="+233..."
            required
          />
        </Field>
        <Field label="Password">
          <PasswordInput
            autoComplete="new-password"
            value={values.password}
            onChange={(e) => setValues({ ...values, password: e.target.value })}
            required
          />
        </Field>
        <Field label="Confirm password">
          <PasswordInput
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(e) =>
              setValues({ ...values, confirmPassword: e.target.value })
            }
            required
          />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-[var(--mm-navy)]">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
