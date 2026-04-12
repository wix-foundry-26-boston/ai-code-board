import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Sandbox } from "@vercel/sandbox";
import type { Task, UpdateTaskRequest, DeleteTaskResponse, ApiError } from "@/lib/types";

export async function GET(
  _request: Request,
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

  const { data: task, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json(task);
}

export async function PATCH(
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

  // Verify task is in "open" status
  const { data: existing } = await supabase
    .from("tasks")
    .select("status")
    .eq("id", id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (existing.status !== "open") {
    return NextResponse.json(
      { error: "Only open tasks can be edited" },
      { status: 400 }
    );
  }

  const body = (await request.json()) as UpdateTaskRequest;
  const updates: Record<string, string> = {};
  if (body.title?.trim()) updates.title = body.title.trim();
  if (body.description?.trim()) updates.description = body.description.trim();

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 }
    );
  }

  const { data: task, error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(task);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<DeleteTaskResponse | ApiError>> {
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

  // If task is running in a sandbox, stop it
  if (existing.status === "agent_working" && existing.sandbox_id) {
    try {
      const sandbox = await Sandbox.get({ sandboxId: existing.sandbox_id });
      await sandbox.stop();
    } catch {
      // Sandbox may already be stopped or not found - continue with deletion
    }
  }

  const { error } = await supabase.from("tasks").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, killed_sandbox: existing.status === "agent_working" && !!existing.sandbox_id });
}
