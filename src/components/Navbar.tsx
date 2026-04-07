"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Settings, LogOut, Zap } from "lucide-react";
import type { WorkerStatus } from "@/lib/types";

interface NavbarProps {
  workerStatus: WorkerStatus;
  onOpenSettings: () => void;
}

export function Navbar({ workerStatus, onOpenSettings }: NavbarProps) {
  const router = useRouter();
  const supabase = createClient();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <nav className="sticky top-0 z-50 glass border-b border-border bg-bg-secondary/80 backdrop-blur-xl">
      <div className="max-w-[1600px] mx-auto px-6 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple flex items-center justify-center shadow-lg shadow-purple-glow/30">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-bold text-text-primary">Agent Foundry</h1>
        </div>

        {/* Right side */}
        <div className="flex items-center gap-4">
          {/* Worker Status */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-bg-tertiary border border-border">
            <div
              className={`w-2 h-2 rounded-full ${
                workerStatus.active > 0
                  ? "bg-orange animate-pulse-glow"
                  : "bg-green"
              }`}
            />
            <span className="text-sm text-text-secondary">
              <span className="text-text-primary font-medium">
                {workerStatus.active}
              </span>
              /{workerStatus.max} workers
            </span>
          </div>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            title="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-text-secondary hover:text-red hover:bg-bg-tertiary transition-colors"
            title="Sign out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </nav>
  );
}
