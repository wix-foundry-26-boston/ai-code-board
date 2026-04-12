import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { startExecution } from "@/lib/sandbox/agent-runner";
import { checkExecution } from "@/lib/sandbox/result-checker";
import type { Task, ActivityLogEntry, CronCheckResult, CronProcessTasksResponse, ApiError } from "@/lib/types";

export const maxDuration = 300;

function appendLog(
  existing: ActivityLogEntry[] | null | undefined,
  event: string,
  detail?: string
): ActivityLogEntry[] {
  const log = Array.isArray(existing) ? existing : [];
  return [...log, { timestamp: new Date().toISOString(), event, detail }];
}

export async function GET(request: NextRequest): Promise<NextResponse<CronProcessTasksResponse | ApiError>> {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const maxWorkers = parseInt(process.env.MAX_WORKERS || "5", 10);

  // === PHASE 1: Check running workers for completion ===
  const checkResults: CronCheckResult[] = [];

  const { data: workingData } = await supabase
    .from("tasks")
    .select("*")
    .eq("status", "agent_working");

  const workingTasks = (workingData as Task[] | null)?.filter(
    (t) => t.sandbox_id && t.cmd_id
  );

  if (workingTasks?.length) {
    for (const task of workingTasks) {
      try {
        const result = await checkExecution(task.sandbox_id!, task.cmd_id!);

        if (result.status === "running") {
          checkResults.push({ taskId: task.id, status: "still_running" });
          continue;
        }

        if (result.status === "success") {
          await supabase
            .from("tasks")
            .update({
              status: "agent_done",
              agent_output: result.output ?? null,
              sandbox_id: null,
              cmd_id: null,
              activity_log: appendLog(task.activity_log, "completed", "Agent finished successfully"),
            })
            .eq("id", task.id);
          checkResults.push({ taskId: task.id, status: "completed" });
          continue;
        }

        // Failed
        if (task.retry_count < task.max_retries) {
          await supabase
            .from("tasks")
            .update({
              status: "agent_backlog",
              retry_count: task.retry_count + 1,
              error_message: `Attempt ${task.retry_count + 1} failed: ${result.error}`,
              sandbox_id: null,
              cmd_id: null,
              activity_log: appendLog(task.activity_log, "attempt_failed", `Attempt ${task.retry_count + 1}: ${result.error}`),
            })
            .eq("id", task.id);
          checkResults.push({ taskId: task.id, status: "retry_queued", error: result.error });
        } else {
          await supabase
            .from("tasks")
            .update({
              status: "agent_failed",
              error_message: `All ${task.max_retries} attempts failed. Last error: ${result.error}`,
              sandbox_id: null,
              cmd_id: null,
              activity_log: appendLog(task.activity_log, "all_attempts_failed", result.error),
            })
            .eq("id", task.id);
          checkResults.push({ taskId: task.id, status: "failed", error: result.error });
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        checkResults.push({ taskId: task.id, status: "check_error", error: errorMessage });
      }
    }
  }

  // === PHASE 2: Start new tasks from backlog ===
  const startResults: CronCheckResult[] = [];

  const { count: activeCount } = await supabase
    .from("tasks")
    .select("*", { count: "exact", head: true })
    .eq("status", "agent_working");

  const freeSlots = maxWorkers - (activeCount ?? 0);

  if (freeSlots > 0) {
    const { data: backlogTasks } = await supabase
      .from("tasks")
      .select("*")
      .eq("status", "agent_backlog")
      .order("created_at", { ascending: true })
      .limit(freeSlots);

    if (backlogTasks?.length) {
      for (const task of backlogTasks as Task[]) {
        // Guard: don't start tasks that have exhausted retries
        if (task.retry_count >= task.max_retries) {
          await supabase
            .from("tasks")
            .update({
              status: "agent_failed",
              error_message: task.error_message || "All retry attempts exhausted",
              activity_log: appendLog(task.activity_log, "all_attempts_failed", "Retry limit reached"),
            })
            .eq("id", task.id);
          startResults.push({ taskId: task.id, status: "failed", error: "Retries exhausted" });
          continue;
        }

        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", task.user_id)
            .single();

          if (!profile?.anthropic_api_key || !profile?.github_api_key || !profile?.github_repo_url) {
            await supabase
              .from("tasks")
              .update({
                status: "agent_failed",
                error_message: "Missing required configuration (API keys or repo URL)",
                activity_log: appendLog(task.activity_log, "config_error", "Missing API keys or repo URL"),
              })
              .eq("id", task.id);
            startResults.push({ taskId: task.id, status: "failed", error: "Missing config" });
            continue;
          }

          const { sandboxId, cmdId } = await startExecution(task, profile);

          const { data: updated } = await supabase
            .from("tasks")
            .update({
              status: "agent_working",
              sandbox_id: sandboxId,
              cmd_id: cmdId,
              activity_log: appendLog(task.activity_log, "sandbox_started", `Sandbox ${sandboxId} started (attempt ${task.retry_count + 1})`),
            })
            .eq("id", task.id)
            .eq("status", "agent_backlog")
            .select()
            .single();

          if (updated) {
            startResults.push({ taskId: task.id, status: "started" });
          } else {
            startResults.push({ taskId: task.id, status: "skipped", error: "Concurrent update" });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);

          if (task.retry_count < task.max_retries) {
            await supabase
              .from("tasks")
              .update({
                status: "agent_backlog",
                retry_count: task.retry_count + 1,
                error_message: `Attempt ${task.retry_count + 1} failed: ${errorMessage}`,
                activity_log: appendLog(task.activity_log, "start_failed", `Attempt ${task.retry_count + 1}: ${errorMessage}`),
              })
              .eq("id", task.id);
            startResults.push({ taskId: task.id, status: "retry_queued", error: errorMessage });
          } else {
            await supabase
              .from("tasks")
              .update({
                status: "agent_failed",
                error_message: `All ${task.max_retries} attempts failed. Last error: ${errorMessage}`,
                activity_log: appendLog(task.activity_log, "all_attempts_failed", errorMessage),
              })
              .eq("id", task.id);
            startResults.push({ taskId: task.id, status: "failed", error: errorMessage });
          }
        }
      }
    }
  }

  return NextResponse.json({
    checked: checkResults.length,
    checkResults,
    started: startResults.length,
    startResults,
  });
}
