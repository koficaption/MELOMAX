"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/spinner";
import { SearchBar } from "@/components/ui/search-bar";
import { Table, THead, Th, Td } from "@/components/ui/table";
import { UserStatusBadge } from "@/components/ui/badge";
import { formatDate, formatPhone } from "@/lib/format";
import { toUserMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);

  async function load() {
    const supabase = createClient();
    const { data, error: loadError } = await supabase
      .from("mm_profiles")
      .select("id, full_name, email, phone, role, status, created_at, updated_at")
      .order("created_at", { ascending: false });
    if (loadError) throw loadError;
    setUsers(data ?? []);
  }

  useEffect(() => {
    load()
      .catch((err) =>
        setError(toUserMessage(err, "Unable to load users. Please try again.")),
      )
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (user) =>
        user.full_name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        (user.phone ?? "").toLowerCase().includes(q),
    );
  }, [users, query]);

  async function toggleStatus(user: Profile) {
    setSaving(true);
    try {
      const supabase = createClient();
      const nextStatus = user.status === "active" ? "disabled" : "active";
      const { error: updateError } = await supabase
        .from("mm_profiles")
        .update({ status: nextStatus })
        .eq("id", user.id);
      if (updateError) throw updateError;
      toast.success(
        nextStatus === "disabled" ? "Account disabled." : "Account enabled.",
      );
      await load();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to update this account."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleting.id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to delete this account.");
      toast.success("User account deleted.");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(toUserMessage(err, "Unable to delete this account."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader label="Loading users..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Users"
        description="Registered customers and administrators. Passwords are never shown."
      />
      <SearchBar value={query} onChange={setQuery} placeholder="Search name, email or phone" />
      {error ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}
      <Card className="overflow-hidden">
        <Table>
          <THead>
            <tr>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Phone</Th>
              <Th>Role</Th>
              <Th>Status</Th>
              <Th>Registered</Th>
              <Th>Actions</Th>
            </tr>
          </THead>
          <tbody>
            {filtered.map((user) => (
              <tr key={user.id}>
                <Td label="Name" className="font-medium">
                  {user.full_name}
                </Td>
                <Td label="Email">{user.email}</Td>
                <Td label="Phone">{formatPhone(user.phone)}</Td>
                <Td label="Role" className="capitalize">
                  {user.role}
                </Td>
                <Td label="Status">
                  <UserStatusBadge status={user.status} />
                </Td>
                <Td label="Registered">{formatDate(user.created_at)}</Td>
                <Td label="Actions">
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setViewing(user)}>
                      View
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={saving}
                      onClick={() => void toggleStatus(user)}
                    >
                      {user.status === "active" ? "Disable" : "Enable"}
                    </Button>
                    {user.role !== "admin" ? (
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(user)}>
                        Delete
                      </Button>
                    ) : null}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {!filtered.length ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No registered users match this search.
          </p>
        ) : null}
      </Card>

      <Modal open={Boolean(viewing)} title="User details" onClose={() => setViewing(null)}>
        {viewing ? (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Name</dt><dd className="font-medium">{viewing.full_name}</dd></div>
            <div className="flex justify-between"><dt>Email</dt><dd className="font-medium">{viewing.email}</dd></div>
            <div className="flex justify-between"><dt>Phone</dt><dd className="font-medium">{formatPhone(viewing.phone)}</dd></div>
            <div className="flex justify-between"><dt>Role</dt><dd className="font-medium capitalize">{viewing.role}</dd></div>
            <div className="flex justify-between"><dt>Registered</dt><dd className="font-medium">{formatDate(viewing.created_at)}</dd></div>
          </dl>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete user"
        message="Are you sure you want to delete this user account? This cannot be undone."
        loading={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
