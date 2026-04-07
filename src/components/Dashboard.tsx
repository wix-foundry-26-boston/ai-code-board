"use client";

/* eslint-disable react-hooks/set-state-in-effect -- Data fetching on mount requires setState in effects */
import { useState, useEffect, useCallback, useRef } from "react";
import { Navbar } from "./Navbar";
import { TaskBoard } from "./TaskBoard";
import { CreateTaskDialog } from "./dialogs/CreateTaskDialog";
import { EditTaskDialog } from "./dialogs/EditTaskDialog";
import { SettingsDialog } from "./dialogs/SettingsDialog";
import { MoveToBacklogDialog } from "./dialogs/MoveToBacklogDialog";
import type { Task, WorkerStatus } from "@/lib/types";

interface ProfileMaskedLocal {
  has_anthropic_api_key: boolean;
  has_github_api_key: boolean;
  github_repo_url: string | null;
}

const REFRESH_INTERVAL = 5_000; // 5 seconds

interface DashboardProps {
  initialTasks: Task[];
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (res.ok) return (await res.json()) as T;
  } catch {
    // Silently fail on refresh
  }
  return null;
}

export function Dashboard({ initialTasks }: DashboardProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [workerStatus, setWorkerStatus] = useState<WorkerStatus>({
    active: 0,
    max: 5,
  });

  // Dialog state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [movingTask, setMovingTask] = useState<Task | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const settingsPrompted = useRef(false);

  const refreshAll = useCallback(async () => {
    const [tasksData, workerData, profileData] = await Promise.all([
      fetchJson<Task[]>("/api/tasks"),
      fetchJson<WorkerStatus>("/api/workers/status"),
      fetchJson<ProfileMaskedLocal>("/api/settings"),
    ]);
    if (tasksData) setTasks(tasksData);
    if (workerData) setWorkerStatus(workerData);
    if (
      profileData &&
      !settingsPrompted.current &&
      (!profileData.has_anthropic_api_key ||
        !profileData.has_github_api_key ||
        !profileData.github_repo_url)
    ) {
      settingsPrompted.current = true;
      setShowSettings(true);
    }
  }, []);

  const refreshTasksAndWorkers = useCallback(async () => {
    const [tasksData, workerData] = await Promise.all([
      fetchJson<Task[]>("/api/tasks"),
      fetchJson<WorkerStatus>("/api/workers/status"),
    ]);
    if (tasksData) setTasks(tasksData);
    if (workerData) setWorkerStatus(workerData);
  }, []);

  // Initial fetch + polling
  useEffect(() => {
    let active = true;

    refreshAll().then(() => {
      if (!active) return;
      // Start polling after initial load
    });

    const interval = setInterval(() => {
      if (active) refreshTasksAndWorkers();
    }, REFRESH_INTERVAL);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [refreshAll, refreshTasksAndWorkers]);

  const handleCreateTask = async (description: string) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
    });
    if (res.ok) {
      const tasksData = await fetchJson<Task[]>("/api/tasks");
      if (tasksData) setTasks(tasksData);
      setShowCreateDialog(false);
    }
    return res;
  };

  const handleEditTask = async (
    id: string,
    title: string,
    description: string
  ) => {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });
    if (res.ok) {
      const tasksData = await fetchJson<Task[]>("/api/tasks");
      if (tasksData) setTasks(tasksData);
      setEditingTask(null);
    }
    return res;
  };

  const handleDeleteTask = async (id: string) => {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      const tasksData = await fetchJson<Task[]>("/api/tasks");
      if (tasksData) setTasks(tasksData);
    }
  };

  const handleRetryTask = async (id: string, description: string) => {
    const res = await fetch(`/api/tasks/${id}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
    });
    if (res.ok) {
      const tasksData = await fetchJson<Task[]>("/api/tasks");
      if (tasksData) setTasks(tasksData);
    }
    return res;
  };

  const handleMoveToBacklog = async (id: string) => {
    const res = await fetch(`/api/tasks/${id}/move`, { method: "POST" });
    const data = await res.json();

    if (!res.ok && data.error === "missing_settings") {
      setMovingTask(null);
      setShowSettings(true);
      return res;
    }

    if (res.ok) {
      const tasksData = await fetchJson<Task[]>("/api/tasks");
      if (tasksData) setTasks(tasksData);
      setMovingTask(null);
    }
    return res;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        workerStatus={workerStatus}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="flex-1 p-6">
        <TaskBoard
          tasks={tasks}
          onCreateTask={() => setShowCreateDialog(true)}
          onEditTask={setEditingTask}
          onDeleteTask={handleDeleteTask}
          onMoveToBacklog={setMovingTask}
          onRetryTask={handleRetryTask}
        />
      </main>

      {showCreateDialog && (
        <CreateTaskDialog
          onSubmit={handleCreateTask}
          onClose={() => setShowCreateDialog(false)}
        />
      )}

      {editingTask && (
        <EditTaskDialog
          task={editingTask}
          onSubmit={handleEditTask}
          onClose={() => setEditingTask(null)}
        />
      )}

      {movingTask && (
        <MoveToBacklogDialog
          task={movingTask}
          onConfirm={() => handleMoveToBacklog(movingTask.id)}
          onClose={() => setMovingTask(null)}
        />
      )}

      {showSettings && (
        <SettingsDialog
          onClose={() => {
            setShowSettings(false);
            refreshAll();
          }}
        />
      )}
    </div>
  );
}
