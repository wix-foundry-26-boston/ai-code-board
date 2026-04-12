import { Sandbox } from "@vercel/sandbox";
import type { Task, Profile } from "@/lib/types";
import { decrypt } from "@/lib/crypto";
import { enhancePRD } from "@/lib/prd-enhancer";

function convertToHttpsUrl(gitUrl: string, token: string): string {
  // Convert git@github.com:ORG/REPO.git to https://TOKEN@github.com/ORG/REPO.git
  const match = gitUrl.match(/git@github\.com:(.+)$/);
  if (!match) {
    throw new Error(`Invalid git URL format: ${gitUrl}`);
  }
  return `https://${token}@github.com/${match[1]}`;
}

export async function startExecution(
  task: Task,
  profile: Profile
): Promise<{ sandboxId: string; cmdId: string }> {
  if (!profile.anthropic_api_key || !profile.github_api_key || !profile.github_repo_url) {
    throw new Error("Missing required profile configuration");
  }

  const anthropicKey = decrypt(profile.anthropic_api_key);
  const githubKey = decrypt(profile.github_api_key);
  const repoUrl = convertToHttpsUrl(profile.github_repo_url, githubKey);

  // Create sandbox
  const sandbox = await Sandbox.create({
    runtime: "node24",
    timeout: 45 * 60 * 1000, // 45 minutes (max for hobby plan)
  });

  try {
    // Install Claude Code
    const installResult = await sandbox.runCommand("npm", [
      "install",
      "-g",
      "@anthropic-ai/claude-code",
    ]);
    if (installResult.exitCode !== 0) {
      const stderr = await installResult.stderr();
      throw new Error(`Failed to install Claude Code: ${stderr}`);
    }

    // Configure git
    await sandbox.runCommand("git", [
      "config",
      "--global",
      "user.email",
      "agent@foundry.app",
    ]);
    await sandbox.runCommand("git", [
      "config",
      "--global",
      "user.name",
      "Agent Foundry Bot",
    ]);

    // Clone repository
    const cloneResult = await sandbox.runCommand("git", [
      "clone",
      "--depth",
      "1",
      repoUrl,
      "/vercel/sandbox/repo",
    ]);
    if (cloneResult.exitCode !== 0) {
      const stderr = await cloneResult.stderr();
      throw new Error(`Failed to clone repository: ${stderr}`);
    }

    // Enhance the PRD before sending to the agent
    const enhancedDescription = await enhancePRD({
      description: task.description,
      anthropicApiKey: anthropicKey,
      baseUrl: profile.proxy_url ?? undefined,
      retryContext:
        task.retry_count > 0
          ? { attempt: task.retry_count + 1, previousError: task.error_message }
          : undefined,
    });

    // Build the prompt that instructs Claude to make changes and push
    const branchName = `agent/task-${task.id.slice(0, 8)}`;
    const fullPrompt = `You are working in a git repository. Complete the following task, then commit and push your changes.

TASK:
${enhancedDescription}

After completing ALL changes:
1. Create a new branch named "${branchName}"
2. Stage all modified/new files
3. Commit with a descriptive message summarizing what you changed
4. Push the branch to origin

Important: Make sure all changes compile/work correctly before committing.`;

    // Run Claude Code as a detached command
    const cmd = await sandbox.runCommand({
      cmd: "claude",
      args: [
        "-p",
        fullPrompt,
        "--output-format",
        "json",
        "--dangerously-skip-permissions",
      ],
      cwd: "/vercel/sandbox/repo",
      detached: true,
      env: {
        ANTHROPIC_API_KEY: anthropicKey,
        ...(profile.proxy_url
          ? { ANTHROPIC_BASE_URL: profile.proxy_url }
          : {}),
      },
    });

    return { sandboxId: sandbox.sandboxId, cmdId: cmd.cmdId };
  } catch (error) {
    // Clean up sandbox on setup failure
    try {
      await sandbox.stop();
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}
