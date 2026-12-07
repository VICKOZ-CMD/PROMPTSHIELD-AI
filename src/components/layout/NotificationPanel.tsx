"use client";

import { useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { DEMO_NOTIFICATIONS } from "@/mock-data/demoData";
import type { NotificationItem } from "@/types/security";
import { formatTimestamp } from "@/utils/formatters";
import { useToast } from "@/components/shared/Toast";
import { cn } from "@/utils/cn";

export function NotificationPanel() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);

  const unreadCount = items.filter((i) => !i.read).length;

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    showToast("All notifications marked as read", "success");
  };

  const clearAll = () => {
    setItems([]);
    showToast("Notifications cleared", "info");
  };

  const toggleRead = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, read: !item.read } : item
      )
    );
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle notifications"
        aria-expanded={open}
        className="relative rounded-lg border border-slate-800 bg-[#0C121E] p-2 text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-100"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 font-mono-tech text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-800 bg-[#0C121E]/95 p-3 shadow-2xl backdrop-blur-md"
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-semibold text-slate-100">
                Security Alerts (Demo)
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={items.length === 0}
                  className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline disabled:opacity-40"
                >
                  <CheckCheck className="h-3 w-3" />
                  Read all
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={items.length === 0}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-400 disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No active notifications.
              </p>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleRead(item.id)}
                      className={cn(
                        "w-full rounded-lg border p-2.5 text-left transition-colors",
                        item.read
                          ? "border-slate-800/80 bg-[#080D17]/70 opacity-70"
                          : "border-cyan-500/30 bg-cyan-500/[0.06]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-100">
                          {item.title}
                        </span>
                        {!item.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {item.message}
                      </p>
                      <span className="font-mono-tech mt-1 block text-[10px] text-slate-500">
                        {formatTimestamp(item.timestamp)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
