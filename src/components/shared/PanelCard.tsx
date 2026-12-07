"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/utils/cn";

interface PanelCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  chamfered?: boolean;
}

export function PanelCard({
  title,
  subtitle,
  action,
  children,
  className,
}: PanelCardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={cn(
        "relative rounded-xl border border-slate-800/90 bg-[#0C121E]/95 p-5 shadow-lg shadow-black/25 backdrop-blur-sm",
        className
      )}
    >
      {(title || subtitle || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div>
            {title && (
              <h2 className="text-sm font-semibold tracking-tight text-slate-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </motion.section>
  );
}
