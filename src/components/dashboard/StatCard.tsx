"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/utils/cn";

interface StatCardProps {
  title: string;
  value: string | number;
  description: string;
  trend?: string;
  trendPositive?: boolean;
  icon: ReactNode;
  accent?: "cyan" | "red" | "green" | "violet";
}

const ACCENT_MAP = {
  cyan: "hover:border-cyan-500/40",
  red: "hover:border-red-500/40",
  green: "hover:border-emerald-500/40",
  violet: "hover:border-indigo-500/40",
};

export function StatCard({
  title,
  value,
  description,
  trend,
  trendPositive = true,
  icon,
  accent = "cyan",
}: StatCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className={cn(
        "relative rounded-xl border border-slate-800/90 bg-[#0C121E]/95 p-5 shadow-lg shadow-black/20 transition-colors",
        ACCENT_MAP[accent]
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-400">{title}</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[9px] text-cyan-300">
            DEMO
          </span>
        </div>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#080D17]">
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-semibold tracking-tight text-slate-50 tabular-nums sm:text-3xl">
          {value}
        </p>
        {trend && (
          <span
            className={cn(
              "rounded-md px-2 py-0.5 font-mono-tech text-[11px] font-medium",
              trendPositive
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-red-500/10 text-red-400"
            )}
          >
            {trend}
          </span>
        )}
      </div>

      <p className="mt-1.5 text-xs text-slate-400">{description}</p>
    </motion.div>
  );
}
