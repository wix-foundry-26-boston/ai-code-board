import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkExecution } from "@/lib/sandbox/result-checker";
import type { Task, ActivityLogEntry, CronCheckResult, CronCheckWorkersResponse, ApiError } from "@/lib/types";

function appendLog(
  existing: ActivityLogEntry[] | null | undefined,
  event: string,
  detail?: string
): ActivityLogEntry[] {
  const log = Array.isArray(existing) ? existing : [];
  return [...log, { timestamp: new Date().toISOString(), event, detail }];
}

export const maxDuration = 300;

export async function GET(request: NextRequest): Promise<NextResponse<CronCheckWorkersResponse | ApiError>> {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Fetch all tasks currently being worked on
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("status", "agent_working");

  const workingTasks = (data as Task[] | null)?.filter(
    (t) => t.sandbox_id && t.cmd_id
  );

  if (error || !workingTasks?.length) {
    return NextResponse.json({ message: "No active workers", checked: 0, results: [] });
  }

  const results: CronCheckResult[] = [];

  for (const task of workingTasks) {
    try {
      const result = await checkExecution(task.sandbox_id!, task.cmd_id!);

      if (result.status === "running") {
        results.push({ taskId: task.id, status: "still_running" });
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
        results.push({ taskId: task.id, status: "completed" });
        continue;
      }

      // Failed - check if retries remain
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
        results.push({ taskId: task.id, status: "retry_queued", error: result.error });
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
        results.push({ taskId: task.id, status: "failed", error: result.error });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      results.push({ taskId: task.id, status: "check_error", error: errorMessage });
    }
  }

  return NextResponse.json({ checked: results.length, results });
}
