export type TaskStatus =
  | "open"
  | "agent_backlog"
  | "agent_working"
  | "agent_done"
  | "agent_failed";

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Your Tasks",
  agent_backlog: "Agent Backlog",
  agent_working: "Agent Working On It",
  agent_done: "Agent Did It",
  agent_failed: "Agent Failed It",
};

export const TASK_STATUS_ORDER: TaskStatus[] = [
  "open",
  "agent_backlog",
  "agent_working",
  "agent_done",
  "agent_failed",
];

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  retry_count: number;
  max_retries: number;
  agent_output: Record<string, unknown> | null;
  error_message: string | null;
  sandbox_id: string | null;
  cmd_id: string | null;
  activity_log: ActivityLogEntry[];
  created_at: string;
  updated_at: string;
}

export interface ActivityLogEntry {
  timestamp: string;
  event: string;
  detail?: string;
}

export interface Profile {
  id: string;
  anthropic_api_key: string | null;
  github_api_key: string | null;
  github_repo_url: string | null;
  proxy_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileMasked {
  id: string;
  has_anthropic_api_key: boolean;
  has_github_api_key: boolean;
  github_repo_url: string | null;
  proxy_url: string | null;
}

export interface WorkerStatus {
  active: number;
  max: number;
}

