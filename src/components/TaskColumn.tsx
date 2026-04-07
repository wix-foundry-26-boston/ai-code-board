"use client";

import { Plus } from "lucide-react";
import { TaskCard } from "./TaskCard";
import type { Task, TaskStatus } from "@/lib/types";

interface TaskColumnProps {
  title: string;
  tasks: Task[];
  status: TaskStatus;
  statusColor: string;
  onCreateTask?: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onMoveToBacklog: (task: Task) => void;
  onRetryTask?: (id: string, description: string) => Promise<Response>;
}

export function TaskColumn({
  title,
  tasks,
  status,
  statusColor,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onMoveToBacklog,
  onRetryTask,
}: TaskColumnProps) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-10rem)]">
      {/* Column header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${statusColor}`} />
          <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
            {title}
          </h2>
          <span className="text-xs text-text-muted bg-bg-tertiary px-2 py-0.5 rounded-full">
            {tasks.length}
          </span>
        </div>
        {onCreateTask && (
          <button
            onClick={onCreateTask}
            className="p-1 rounded-md text-text-secondary hover:text-purple hover:bg-purple/10 transition-colors"
            title="Create task"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Column divider with gradient */}
      <div className={`h-0.5 ${statusColor} rounded-full mb-4 opacity-50`} />

      {/* Cards */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onEdit={status === "open" ? () => onEditTask(task) : undefined}
            onDelete={() => onDeleteTask(task.id)}
            onMoveToBacklog={
              status === "open" ? () => onMoveToBacklog(task) : undefined
            }
            onRetryTask={onRetryTask}
          />
        ))}

        {tasks.length === 0 && onCreateTask && (
          <button
            onClick={onCreateTask}
            className="w-full py-8 rounded-xl border-2 border-dashed border-border hover:border-purple/50 text-text-muted hover:text-purple transition-all flex flex-col items-center gap-2 group"
          >
            <Plus className="w-6 h-6 group-hover:scale-110 transition-transform" />
            <span className="text-sm">Create your first task</span>
          </button>
        )}

        {tasks.length === 0 && !onCreateTask && (
          <div className="text-center py-12 text-text-muted text-sm">
            No tasks
          </div>
        )}
      </div>
    </div>
  );
}
