"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { SIDEBAR_NAV_ITEMS } from "@/lib/constants";

const SECTION_KEYWORDS = [
  { label: "Recent Security Activity", href: "/dashboard", group: "Dashboard" },
  { label: "Threat Overview Panel", href: "/dashboard", group: "Dashboard" },
  { label: "System Health Monitor", href: "/dashboard", group: "Dashboard" },
  { label: "Security Analytics Chart", href: "/dashboard", group: "Dashboard" },
  { label: "Quick Action Center", href: "/dashboard", group: "Dashboard" },
];

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const navResults = SIDEBAR_NAV_ITEMS.map((item) => ({
      label: item.label,
      href: item.href,
      group: "Route",
    }));
    const all = [...navResults, ...SECTION_KEYWORDS];
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  const navigateTo = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open global search"
        className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0C121E] px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200"
      >
        <Search className="h-3.5 w-3.5 text-cyan-400" />
        <span className="hidden md:inline">Search...</span>
        <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-400 sm:inline">
          Ctrl+K
        </kbd>
      </button>

      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
            role="dialog"
            aria-modal="true"
            aria-label="Global Search"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-slate-700/80 bg-[#0C121E] shadow-2xl"
            >
              <div className="flex items-center gap-2.5 border-b border-slate-800 px-4 py-3">
                <Search className="h-4 w-4 text-cyan-400" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search routes or dashboard sections..."
                  className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close search"
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto p-2">
                {results.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No matching routes or sections found.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {results.map((item) => (
                      <li key={`${item.group}-${item.label}`}>
                        <button
                          type="button"
                          onClick={() => navigateTo(item.href)}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-slate-200 transition-colors hover:bg-slate-800/70 hover:text-cyan-300"
                        >
                          <div>
                            <span className="font-medium">{item.label}</span>
                            <span className="ml-2 font-mono-tech text-[10px] text-slate-500">
                              {item.group}
                            </span>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
