"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  HelpCircle,
  Menu,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { ROUTE_BREADCRUMB_MAP } from "@/lib/constants";
import { GlobalSearch } from "./GlobalSearch";
import { NotificationPanel } from "./NotificationPanel";
import { Modal } from "@/components/shared/Modal";
import { useToast } from "@/components/shared/Toast";

interface TopNavProps {
  onOpenMobileMenu: () => void;
  gridEnabled: boolean;
  onToggleGrid: () => void;
}

export function TopNav({
  onOpenMobileMenu,
  gridEnabled,
  onToggleGrid,
}: TopNavProps) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const currentTitle = ROUTE_BREADCRUMB_MAP[pathname] ?? "Dashboard";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-800/90 bg-[#080D17]/85 px-4 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-lg border border-slate-800 bg-[#0C121E] p-1.5 text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-100 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
            <Link
              href="/dashboard"
              className="hidden text-slate-400 transition-colors hover:text-slate-200 sm:inline"
            >
              PromptShield
            </Link>
            <ChevronRight className="hidden h-3.5 w-3.5 text-slate-600 sm:inline" />
            <span className="truncate font-medium text-slate-100">
              {currentTitle}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <GlobalSearch />
          <NotificationPanel />

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Open terminal help"
            className="rounded-lg border border-slate-800 bg-[#0C121E] p-2 text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-100"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-label="Open operator menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0C121E] px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:border-slate-700"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-400">
                <User className="h-3.5 w-3.5" />
              </span>
              <span className="hidden font-medium sm:inline">Operator</span>
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-slate-800 bg-[#0C121E]/95 p-3 shadow-2xl backdrop-blur-md"
                >
                  <div className="border-b border-slate-800 pb-2.5">
                    <p className="text-xs font-semibold text-slate-100">
                      Operator
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Security Console (Live)
                    </p>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleGrid();
                        showToast(
                          `Background grid ${gridEnabled ? "disabled" : "enabled"}`,
                          "info"
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#080D17] px-2.5 py-2 text-xs text-slate-200 hover:border-slate-700"
                    >
                      <span className="flex items-center gap-2">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                        Subtle Grid
                      </span>
                      <span className="font-mono-tech text-[10px] text-cyan-300">
                        {gridEnabled ? "ON" : "OFF"}
                      </span>
                    </button>

                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg border border-slate-800 bg-[#080D17] px-2.5 py-2 text-center text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100"
                    >
                      Open Settings
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <Modal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Platform Help & Shortcuts"
      >
        <div className="space-y-3 text-xs text-slate-400">
          <p className="leading-relaxed text-slate-200">
            Welcome to <span className="font-semibold text-cyan-300">PROMPTSHIELD AI</span>.
            Scanner, playground, threats, and analytics are connected to the live FastAPI backend.
            <span className="ml-1 font-mono-tech text-emerald-300">LIVE ENGINE</span>
          </p>
          <div className="space-y-2 rounded-lg border border-slate-800 bg-[#080D17] p-3 font-mono-tech">
            <div className="flex justify-between">
              <span>Global Search</span>
              <span className="text-cyan-300">Ctrl + K</span>
            </div>
            <div className="flex justify-between">
              <span>Close Dialog / Search</span>
              <span className="text-cyan-300">Escape</span>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
