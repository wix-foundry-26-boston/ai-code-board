"use client";

import { useState } from "react";
import { X } from "lucide-react";

interface CreateTaskDialogProps {
  onSubmit: (description: string) => Promise<Response>;
  onClose: () => void;
}

export function CreateTaskDialog({ onSubmit, onClose }: CreateTaskDialogProps) {
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await onSubmit(description);
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create task");
      }
    } catch {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="glass rounded-2xl w-full max-w-lg p-6 bg-bg-secondary">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-text-primary">
            Create New Task
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red/10 border border-red/20 text-red text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Instructions for Agent
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={8}
              className="w-full px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all resize-none font-mono text-sm"
              placeholder="Describe what the AI agent should do. Be specific about files to change, features to add, or bugs to fix..."
              autoFocus
            />
            <p className="mt-1 text-xs text-text-muted">
              A title will be generated automatically
            </p>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg text-sm bg-purple hover:bg-purple-hover text-white font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-glow/20"
            >
              {loading ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
