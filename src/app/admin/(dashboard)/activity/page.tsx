"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { Table, THead, Th, Td } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { ActivityLog } from "@/types/database";

export default function AdminActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    void (async () => {
      try {
        const { data, error: loadError } = await supabase
          .from("mm_activity_logs")
          .select("*, actor:mm_profiles!actor_id(full_name, email)")
          .order("created_at", { ascending: false })
          .limit(200);
        if (loadError) throw loadError;
        setLogs((data ?? []) as ActivityLog[]);
      } catch (err) {
        setError(toUserMessage(err, "Unable to load activity. Please try again."));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <PageLoader label="Loading activity..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit"
        title="Activity log"
        description="Important administrator actions such as adding, updating and deleting stock."
      />
      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}
      <Card className="overflow-hidden">
        <Table>
          <THead>
            <tr>
              <Th>Admin</Th>
              <Th>Action</Th>
              <Th>Item</Th>
              <Th>Date</Th>
              <Th>Time</Th>
            </tr>
          </THead>
          <tbody>
            {logs.map((log) => {
              const when = formatDateTime(log.created_at);
              return (
                <tr key={log.id}>
                  <Td label="Admin">
                    {log.actor?.full_name || log.actor?.email || "System"}
                  </Td>
                  <Td label="Action">{log.action}</Td>
                  <Td label="Item">{log.item_name || "—"}</Td>
                  <Td label="Date">{when.date}</Td>
                  <Td label="Time">{when.time}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {!logs.length ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No administrator activity recorded yet.
          </p>
        ) : null}
      </Card>
    </div>
  );
}
