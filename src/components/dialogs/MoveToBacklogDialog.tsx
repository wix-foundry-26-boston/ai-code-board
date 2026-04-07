"use client";

import { useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import type { Task } from "@/lib/types";

interface MoveToBacklogDialogProps {
  task: Task;
  onConfirm: () => Promise<Response | undefined>;
  onClose: () => void;
}

export function MoveToBacklogDialog({
  task,
  onConfirm,
  onClose,
}: MoveToBacklogDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setLoading(true);

    try {
      const res = await onConfirm();
      if (res && !res.ok) {
        const data = await res.json();
        if (data.error !== "missing_settings") {
          setError(data.message || data.error || "Failed to move task");
        }
      }
    } catch {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="glass rounded-2xl w-full max-w-md p-6 bg-bg-secondary">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cyan/10 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-cyan" />
            </div>
            <h2 className="text-lg font-semibold text-text-primary">
              Queue Task
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-text-secondary mb-2">
          This will put your task in a queue for an AI agent to work on.
        </p>
        <div className="p-3 rounded-lg bg-bg-primary border border-border mb-4">
          <p className="text-sm font-medium text-text-primary">{task.title}</p>
          <p className="text-xs text-text-muted mt-1 line-clamp-2">
            {task.description}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red/10 border border-red/20 text-red text-sm">
            {error}
          </div>
        )}

        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm bg-cyan hover:bg-cyan-hover text-white font-medium transition-all disabled:opacity-50"
          >
            {loading ? "Queuing..." : "Queue for Agent"}
          </button>
        </div>
      </div>
    </div>
  );
}
