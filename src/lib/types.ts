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

// ── API Request Types ──

export interface CreateTaskRequest {
  description: string;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
}

export interface RetryTaskRequest {
  description: string;
}

export interface UpdateSettingsRequest {
  anthropic_api_key?: string | null;
  github_api_key?: string | null;
  github_repo_url?: string | null;
  proxy_url?: string | null;
}

export interface RevealKeyRequest {
  field: "anthropic_api_key" | "github_api_key";
}

// ── API Response Types ──

export interface ApiError {
  error: string;
}

export interface MissingSettingsError extends ApiError {
  error: "missing_settings";
  missing: string[];
  message: string;
}

export interface DeleteTaskResponse {
  success: boolean;
  killed_sandbox: boolean;
}

export interface SettingsResponse {
  id: string;
  has_anthropic_api_key: boolean;
  has_github_api_key: boolean;
  anthropic_api_key_masked: string | null;
  github_api_key_masked: string | null;
  github_repo_url: string | null;
  proxy_url: string | null;
}

export interface RevealKeyResponse {
  value: string;
}

export interface CronCheckResult {
  taskId: string;
  status: string;
  error?: string;
}

export interface CronProcessTasksResponse {
  checked: number;
  checkResults: CronCheckResult[];
  started: number;
  startResults: CronCheckResult[];
}

export interface CronCheckWorkersResponse {
  checked: number;
  results: CronCheckResult[];
  message?: string;
}

