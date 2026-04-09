import { Sandbox } from "@vercel/sandbox";

const MAX_OUTPUT_EXCERPT_LENGTH = 2000;

export interface CheckResult {
  status: "running" | "success" | "failed";
  output?: Record<string, unknown>;
  error?: string;
  stdout?: string;
  stderr?: string;
}

async function tryGetCommandOutput(
  sandbox: Awaited<ReturnType<typeof Sandbox.get>>,
  cmdId: string
): Promise<{ stdout: string; stderr: string; exitCode: number | null }> {
  try {
    const cmd = await sandbox.getCommand(cmdId);
    const stdout = await cmd.stdout();
    const stderr = await cmd.stderr();
    return { stdout, stderr, exitCode: cmd.exitCode };
  } catch {
    return { stdout: "", stderr: "", exitCode: null };
  }
}

export async function checkExecution(
  sandboxId: string,
  cmdId: string
): Promise<CheckResult> {
  let sandbox: Awaited<ReturnType<typeof Sandbox.get>>;

  try {
    sandbox = await Sandbox.get({ sandboxId });
  } catch (error) {
    return {
      status: "failed",
      error: `Sandbox not found or crashed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  // Always try to get command output, even if sandbox stopped
  const { stdout, stderr, exitCode } = await tryGetCommandOutput(sandbox, cmdId);

  // Check if sandbox itself has failed/stopped
  if (sandbox.status === "failed" || sandbox.status === "stopped") {
    // If command completed successfully before sandbox stopped, treat as success
    if (exitCode === 0 && stdout) {
      let output: Record<string, unknown> = {};
      try {
        output = JSON.parse(stdout);
      } catch {
        output = { raw_output: stdout };
      }
      return { status: "success", output, stdout, stderr };
    }

    // Build a detailed error message
    const details: string[] = [`Sandbox ${sandbox.status}`];
    if (exitCode !== null && exitCode !== 0) {
      details.push(`Exit code: ${exitCode}`);
    }
    if (stderr) {
      details.push(`stderr: ${stderr.slice(0, MAX_OUTPUT_EXCERPT_LENGTH)}`);
    }
    if (stdout && exitCode !== 0) {
      details.push(`stdout: ${stdout.slice(0, MAX_OUTPUT_EXCERPT_LENGTH)}`);
    }
    if (!stderr && !stdout) {
      details.push("No output captured (sandbox likely timed out before command produced output)");
    }

    return {
      status: "failed",
      error: details.join("\n"),
      stdout,
      stderr,
    };
  }

  // Sandbox is still running - check command state
  if (exitCode === null || exitCode === undefined) {
    // Check if Claude Code already produced a JSON result even though exitCode is null
    // (detached commands sometimes don't update exitCode after process exits)
    if (stdout) {
      try {
        const parsed = JSON.parse(stdout);
        if (parsed.type === "result") {
          try { await sandbox.stop(); } catch { /* ignore */ }

          if (parsed.is_error) {
            return {
              status: "failed",
              error: parsed.result || "Claude Code returned an error",
              output: parsed,
              stdout,
              stderr,
            };
          }
          return { status: "success", output: parsed, stdout, stderr };
        }
      } catch {
        // stdout isn't valid JSON yet - still running
      }
    }
    return { status: "running" };
  }

  if (exitCode === 0) {
    let output: Record<string, unknown> = {};
    try {
      output = JSON.parse(stdout);
    } catch {
      output = { raw_output: stdout };
    }

    try {
      await sandbox.stop();
    } catch {
      // Ignore
    }

    return { status: "success", output, stdout, stderr };
  }

  // Non-zero exit code
  try {
    await sandbox.stop();
  } catch {
    // Ignore
  }

  return {
    status: "failed",
    error: stderr || stdout || `Claude Code exited with code ${exitCode}`,
    stdout,
    stderr,
  };
}
