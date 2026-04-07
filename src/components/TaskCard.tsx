"use client";

import { useState } from "react";
import {
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ScrollText,
  RotateCcw,
  Copy,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Task } from "@/lib/types";

function AgentOutput({ output, expanded, onToggle }: {
  output: Record<string, unknown>;
  expanded: boolean;
  onToggle: () => void;
}) {
  const result = output.result as string | undefined;
  const durationMs = output.duration_ms as number | undefined;
  const costUsd = output.total_cost_usd as number | undefined;
  const numTurns = output.num_turns as number | undefined;
  const modelUsage = output.modelUsage as Record<string, unknown> | undefined;

  return (
    <div className="mb-3 space-y-2">
      {result && (
        <div className="p-3 rounded-lg bg-green/5 border border-green/15">
          <p className="text-xs text-text-primary leading-relaxed">
            {result}
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-[10px] text-text-muted">
        {durationMs != null && (
          <span className="px-1.5 py-0.5 rounded bg-bg-tertiary">
            {(durationMs / 1000).toFixed(1)}s
          </span>
        )}
        {costUsd != null && (
          <span className="px-1.5 py-0.5 rounded bg-bg-tertiary">
            ${costUsd.toFixed(4)}
          </span>
        )}
        {numTurns != null && (
          <span className="px-1.5 py-0.5 rounded bg-bg-tertiary">
            {numTurns} turns
          </span>
        )}
        {modelUsage && (
          <span className="px-1.5 py-0.5 rounded bg-bg-tertiary">
            {Object.keys(modelUsage).join(", ")}
          </span>
        )}
      </div>
      <button
        onClick={onToggle}
        className="flex items-center gap-1 text-[10px] text-text-muted hover:text-text-secondary transition-colors"
      >
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {expanded ? "Hide" : "Show"} raw output
      </button>
      {expanded && (
        <pre className="p-3 rounded-lg bg-bg-primary border border-border text-[10px] text-text-secondary overflow-x-auto max-h-48 overflow-y-auto font-mono">
          {JSON.stringify(output, null, 2)}
        </pre>
      )}
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  onEdit?: () => void;
  onDelete?: () => void;
  onMoveToBacklog?: () => void;
  onRetryTask?: (id: string, description: string) => Promise<Response>;
}

export function TaskCard({ task, onEdit, onDelete, onMoveToBacklog, onRetryTask }: TaskCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showRetryForm, setShowRetryForm] = useState(false);
  const [retryDescription, setRetryDescription] = useState(task.description);
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState(false);

  const isWorking = task.status === "agent_working";
  const isBacklog = task.status === "agent_backlog";
  const isDone = task.status === "agent_done";
  const isFailed = task.status === "agent_failed";
  const hasLogs = task.activity_log && task.activity_log.length > 0;
  const needsConfirm = isWorking || isBacklog;

  async function handleDelete() {
    if (!onDelete) return;
    if (needsConfirm && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    onDelete();
  }

  async function handleRetry() {
    if (!onRetryTask) return;
    setRetrying(true);
    try {
      await onRetryTask(task.id, retryDescription);
    } finally {
      setRetrying(false);
      setShowRetryForm(false);
    }
  }

  return (
    <div
      className={cn(
        "glass rounded-xl p-4 transition-all group",
        isWorking && "border-orange/30 shadow-lg shadow-orange/5",
        isDone && "border-green/20",
        isFailed && "border-red/20"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-sm font-medium text-text-primary leading-tight">
          {task.title}
        </h3>
        {isWorking && (
          <Loader2 className="w-4 h-4 text-orange animate-spin shrink-0" />
        )}
        {isDone && (
          <CheckCircle2 className="w-4 h-4 text-green shrink-0" />
        )}
        {isFailed && <XCircle className="w-4 h-4 text-red shrink-0" />}
      </div>

      {/* Description (truncated) */}
      {!showRetryForm && (
        <p className="text-xs text-text-secondary line-clamp-2 mb-3">
          {task.description}
        </p>
      )}

      {/* Retry count badge */}
      {task.retry_count > 0 && (
        <div className="mb-3">
          <span className="text-xs px-2 py-0.5 rounded-full bg-orange/10 text-orange border border-orange/20">
            {isFailed ? "Failed after" : "Retry"} {task.retry_count}/{task.max_retries}
          </span>
        </div>
      )}

      {/* Error message for working tasks (previous attempt error) */}
      {isWorking && task.error_message && (
        <div className="mb-3 p-2 rounded-lg bg-orange/5 border border-orange/10">
          <p className="text-[10px] font-medium text-orange/70 mb-0.5">Previous attempt:</p>
          <p className="text-xs text-orange/60 line-clamp-2">
            {task.error_message}
          </p>
        </div>
      )}

      {/* Error message for failed tasks */}
      {isFailed && task.error_message && !showRetryForm && (
        <div className="mb-3 p-2 rounded-lg bg-red/5 border border-red/10 max-h-40 overflow-y-auto">
          <pre className="text-xs text-red/80 whitespace-pre-wrap break-words font-mono">
            {task.error_message}
          </pre>
        </div>
      )}

      {/* Save & Retry form for failed tasks */}
      {isFailed && showRetryForm && (
        <div className="mb-3">
          <label className="block text-[10px] font-medium text-text-secondary mb-1">
            Edit instructions and retry:
          </label>
          <textarea
            value={retryDescription}
            onChange={(e) => setRetryDescription(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 rounded-lg bg-bg-primary border border-border text-text-primary text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all resize-none"
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleRetry}
              disabled={retrying || !retryDescription.trim()}
              className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs bg-purple hover:bg-purple-hover text-white transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              {retrying ? "Retrying..." : "Save & Retry"}
            </button>
            <button
              onClick={() => {
                setShowRetryForm(false);
                setRetryDescription(task.description);
              }}
              className="px-3 py-1.5 rounded-md text-xs text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Agent output */}
      {isDone && task.agent_output && (
        <AgentOutput output={task.agent_output} expanded={expanded} onToggle={() => setExpanded(!expanded)} />
      )}

      {/* Activity Log (expandable) */}
      {hasLogs && (
        <div className="mb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary transition-colors"
            >
              <ScrollText className="w-3 h-3" />
              {showLogs ? "Hide" : "Show"} activity log ({task.activity_log.length})
            </button>
            {showLogs && (
              <button
                onClick={() => {
                  const text = task.activity_log
                    .map((e) => `[${new Date(e.timestamp).toLocaleString()}] ${e.event}${e.detail ? ": " + e.detail : ""}`)
                    .join("\n");
                  navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary transition-colors"
                title="Copy log to clipboard"
              >
                {copied ? <Check className="w-3 h-3 text-green" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>
          {showLogs && (
            <div className="mt-2 p-3 rounded-lg bg-bg-primary border border-border space-y-2 max-h-48 overflow-y-auto">
              {task.activity_log.map((entry, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="text-text-muted shrink-0 font-mono text-[10px]">
                    {new Date(entry.timestamp).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                  <div className="min-w-0">
                    <span
                      className={cn(
                        "font-medium",
                        entry.event === "completed" && "text-green",
                        entry.event === "sandbox_started" && "text-cyan",
                        entry.event.includes("failed") && "text-red",
                        entry.event === "retried_by_user" && "text-purple"
                      )}
                    >
                      {entry.event.replace(/_/g, " ")}
                    </span>
                    {entry.detail && (
                      <p className="text-text-muted mt-0.5 break-words whitespace-pre-wrap">
                        {entry.detail}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirm delete banner for active tasks */}
      {confirmDelete && (
        <div className="mb-3 p-2 rounded-lg bg-red/10 border border-red/20">
          <p className="text-xs text-red mb-2">
            {isWorking
              ? "This will kill the running sandbox and delete the task."
              : "This task is queued for processing. Delete anyway?"}
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-2 py-1 rounded-md text-xs bg-red hover:bg-red-hover text-white transition-colors disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Yes, delete"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-2 py-1 rounded-md text-xs text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1 pt-2 border-t border-border/50 opacity-0 group-hover:opacity-100 transition-opacity">
        {onMoveToBacklog && (
          <button
            onClick={onMoveToBacklog}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-cyan hover:bg-cyan/10 transition-colors"
          >
            <ArrowRight className="w-3 h-3" />
            Send to Agent
          </button>
        )}
        {isFailed && onRetryTask && !showRetryForm && (
          <button
            onClick={() => setShowRetryForm(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-purple hover:bg-purple/10 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Edit & Retry
          </button>
        )}
        <div className="flex-1" />
        {onEdit && (
          <button
            onClick={onEdit}
            className="p-1.5 rounded-md text-text-muted hover:text-purple hover:bg-purple/10 transition-colors"
            title="Edit"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-1.5 rounded-md text-text-muted hover:text-red hover:bg-red/10 transition-colors disabled:opacity-50"
            title="Delete"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Timestamp */}
      <div className="mt-2 text-[10px] text-text-muted">
        {new Date(task.created_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </div>
    </div>
  );
}
