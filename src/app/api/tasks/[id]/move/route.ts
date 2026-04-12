import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Task, MissingSettingsError, ApiError } from "@/lib/types";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<Task | MissingSettingsError | ApiError>> {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify task is in "open" status
  const { data: task } = await supabase
    .from("tasks")
    .select("status")
    .eq("id", id)
    .single();

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (task.status !== "open") {
    return NextResponse.json(
      { error: "Only open tasks can be moved to the agent backlog" },
      { status: 400 }
    );
  }

  // Check that the user has required settings
  const { data: profile } = await supabase
    .from("profiles")
    .select("anthropic_api_key, github_api_key, github_repo_url")
    .eq("id", user.id)
    .single();

  const missing: string[] = [];
  if (!profile?.anthropic_api_key) missing.push("Anthropic API Key");
  if (!profile?.github_api_key) missing.push("GitHub API Key");
  if (!profile?.github_repo_url) missing.push("GitHub Repository URL");

  if (missing.length > 0) {
    return NextResponse.json(
      {
        error: "missing_settings",
        missing,
        message: `Please configure: ${missing.join(", ")}`,
      },
      { status: 400 }
    );
  }

  // Move to agent_backlog
  const { data: updated, error } = await supabase
    .from("tasks")
    .update({ status: "agent_backlog" })
    .eq("id", id)
    .eq("status", "open") // Optimistic lock
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Failed to move task. It may have already been moved." },
      { status: 409 }
    );
  }

  return NextResponse.json(updated);
}
