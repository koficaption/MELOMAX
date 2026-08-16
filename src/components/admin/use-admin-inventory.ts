"use client";

import { useCallback, useEffect, useState } from "react";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Category, Settings, Tyre } from "@/types/database";

export function useAdminInventory() {
  const [tyres, setTyres] = useState<Tyre[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const supabase = createClient();
    const [tyreRes, catRes, settingsRes] = await Promise.all([
      supabase
        .from("tyres")
        .select("*, category:categories(*)")
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("name"),
      supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (tyreRes.error) throw tyreRes.error;
    if (catRes.error) throw catRes.error;
    setTyres(tyreRes.data ?? []);
    setCategories(catRes.data ?? []);
    setSettings(settingsRes.data);
  }, []);

  useEffect(() => {
    reload()
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load tyres. Please try again.")),
      )
      .finally(() => setLoading(false));
  }, [reload]);

  return { tyres, categories, settings, loading, error, reload, setError };
}
