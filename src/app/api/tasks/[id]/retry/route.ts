import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Task, RetryTaskRequest, ApiError } from "@/lib/types";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<Task | ApiError>> {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (existing.status !== "agent_failed") {
    return NextResponse.json(
      { error: "Only failed tasks can be retried" },
      { status: 400 }
    );
  }

  const body = (await request.json()) as RetryTaskRequest;
  const description = body.description?.trim();

  if (!description) {
    return NextResponse.json(
      { error: "Description is required" },
      { status: 400 }
    );
  }

  // Update description, reset retry count, move to backlog
  const existingLog = Array.isArray(existing.activity_log) ? existing.activity_log : [];
  const { data: task, error } = await supabase
    .from("tasks")
    .update({
      description,
      status: "agent_backlog",
      retry_count: 0,
      error_message: null,
      sandbox_id: null,
      cmd_id: null,
      activity_log: [
        ...existingLog,
        {
          timestamp: new Date().toISOString(),
          event: "retried_by_user",
          detail: "User updated instructions and retried",
        },
      ],
    })
    .eq("id", id)
    .eq("status", "agent_failed")
    .select()
    .single();

  if (error || !task) {
    return NextResponse.json(
      { error: "Failed to retry task" },
      { status: 500 }
    );
  }

  return NextResponse.json(task);
}
