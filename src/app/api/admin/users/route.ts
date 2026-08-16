import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { toUserMessage } from "@/lib/errors";

export async function DELETE(request: Request) {
  try {
    const adminProfile = await getCurrentProfile();
    if (!adminProfile || adminProfile.role !== "admin" || adminProfile.status !== "active") {
      return NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 },
      );
    }

    const { id } = (await request.json()) as { id?: string };
    if (!id) {
      return NextResponse.json({ error: "User id is required." }, { status: 400 });
    }
    if (id === adminProfile.id) {
      return NextResponse.json(
        { error: "You cannot delete your own administrator account." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        {
          error:
            "User deletion requires SUPABASE_SERVICE_ROLE_KEY on the server. Disable the account instead.",
        },
        { status: 400 },
      );
    }

    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: toUserMessage(error, "Unable to delete this account.") },
      { status: 400 },
    );
  }
}
