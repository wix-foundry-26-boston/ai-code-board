"use client";

import { TaskColumn } from "./TaskColumn";
import { TASK_STATUS_ORDER, TASK_STATUS_LABELS } from "@/lib/types";
import type { Task, TaskStatus } from "@/lib/types";

interface TaskBoardProps {
  tasks: Task[];
  onCreateTask: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onMoveToBacklog: (task: Task) => void;
  onRetryTask: (id: string, description: string) => Promise<Response>;
}

const STATUS_COLORS: Record<TaskStatus, string> = {
  open: "bg-purple",
  agent_backlog: "bg-cyan",
  agent_working: "bg-orange",
  agent_done: "bg-green",
  agent_failed: "bg-red",
};

export function TaskBoard({
  tasks,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onMoveToBacklog,
  onRetryTask,
}: TaskBoardProps) {
  const groupedTasks = TASK_STATUS_ORDER.reduce(
    (acc, status) => {
      acc[status] = tasks.filter((t) => t.status === status);
      return acc;
    },
    {} as Record<TaskStatus, Task[]>
  );

  return (
    <div className="max-w-[1920px] mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-5">
        {TASK_STATUS_ORDER.map((status) => (
          <TaskColumn
            key={status}
            title={TASK_STATUS_LABELS[status]}
            tasks={groupedTasks[status] || []}
            status={status}
            statusColor={STATUS_COLORS[status]}
            onCreateTask={status === "open" ? onCreateTask : undefined}
            onEditTask={onEditTask}
            onDeleteTask={onDeleteTask}
            onMoveToBacklog={onMoveToBacklog}
            onRetryTask={status === "agent_failed" ? onRetryTask : undefined}
          />
        ))}
      </div>
    </div>
  );
}
