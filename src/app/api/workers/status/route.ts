import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkerStatus, ApiError } from "@/lib/types";

export async function GET(): Promise<NextResponse<WorkerStatus | ApiError>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { count, error } = await admin
    .from("tasks")
    .select("*", { count: "exact", head: true })
    .eq("status", "agent_working");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    active: count ?? 0,
    max: parseInt(process.env.MAX_WORKERS || "5", 10),
  });
}
