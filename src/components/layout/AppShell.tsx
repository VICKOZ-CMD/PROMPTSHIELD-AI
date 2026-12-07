"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { ToastProvider } from "@/components/shared/Toast";
import { cn } from "@/utils/cn";

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [gridEnabled, setGridEnabled] = useState(true);

  return (
    <ToastProvider>
      <div className="relative flex min-h-screen bg-[#060911] text-slate-100">
        <Sidebar
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
        <div
          className={cn(
            "relative flex min-w-0 flex-1 flex-col",
            gridEnabled && "cyber-grid-bg"
          )}
        >
          <TopNav
            onOpenMobileMenu={() => setMobileOpen(true)}
            gridEnabled={gridEnabled}
            onToggleGrid={() => setGridEnabled((prev) => !prev)}
          />
          <main className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
