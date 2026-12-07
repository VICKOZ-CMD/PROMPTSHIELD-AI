"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  LayoutDashboard,
  Lock,
  Network,
  Radar,
  ScanSearch,
  Settings,
  Shield,
  Terminal,
  X,
} from "lucide-react";
import type { ComponentType } from "react";
import { APP_NAME, SIDEBAR_NAV_ITEMS } from "@/lib/constants";
import { cn } from "@/utils/cn";

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Terminal,
  ScanSearch,
  Radar,
  Lock,
  BarChart3,
  FlaskConical,
  Network,
  Settings,
};

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({
  mobileOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();

  const renderNavContent = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;

    return (
      <div className="flex h-full flex-col border-r border-slate-800/90 bg-[#080D17]">
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-3.5">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-2.5 overflow-hidden text-slate-100 focus:outline-none"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-gradient-to-br from-cyan-500/15 to-indigo-500/15 text-cyan-400">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold tracking-wide text-slate-100">
                  {APP_NAME}
                </span>
                <span className="font-mono-tech block truncate text-[10px] tracking-wider text-slate-400">
                  SECURITY CONSOLE
                </span>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-lg border border-slate-800 p-1.5 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-100 lg:inline-flex"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName] ?? LayoutDashboard;
            const isDashboard =
              item.href === "/dashboard" &&
              (pathname === "/" || pathname === "/dashboard");
            const isAlias =
              (item.href === "/threat-intelligence" && pathname === "/threats") ||
              (item.href === "/model-gateway" && pathname === "/gateway");
            const isActive =
              isDashboard || isAlias || pathname.startsWith(item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                title={isCollapsed ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400",
                  isActive
                    ? "bg-slate-800/80 text-cyan-300 shadow-xs ring-1 ring-cyan-500/25"
                    : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-100",
                  isCollapsed && "justify-center px-2"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-cyan-400"
                      : "text-slate-400 group-hover:text-slate-200"
                  )}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!isCollapsed && (
          <div className="border-t border-slate-800/80 p-3">
            <div className="rounded-lg border border-slate-800 bg-[#0C121E] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] tracking-wider text-slate-400 uppercase">
                  ENGINE STATUS
                </span>
                <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                  LIVE ENGINE
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                Real backend scanning active. Deterministic rules are authoritative; Ollama is supplementary.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 transition-all duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
