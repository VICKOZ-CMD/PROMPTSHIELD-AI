"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  FlaskConical,
  Lock,
  Radar,
  ScanSearch,
  Terminal,
} from "lucide-react";
import type { ComponentType } from "react";
import { PanelCard } from "@/components/shared/PanelCard";

interface QuickAction {
  title: string;
  description: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: "Scan a Prompt",
    description: "Inspect input & output payloads",
    href: "/scanner",
    icon: ScanSearch,
  },
  {
    title: "Open AI Playground",
    description: "Test prompts against guardrails",
    href: "/playground",
    icon: Terminal,
  },
  {
    title: "Explore Threat Intelligence",
    description: "Review active threat patterns",
    href: "/threat-intelligence",
    icon: Radar,
  },
  {
    title: "Protect Sensitive Data",
    description: "Configure PII & secret rules",
    href: "/data-protection",
    icon: Lock,
  },
  {
    title: "View Analytics",
    description: "Inspect risk & latency trends",
    href: "/analytics",
    icon: BarChart3,
  },
  {
    title: "Open Security Lab",
    description: "Run red-team resilience checks",
    href: "/red-team",
    icon: FlaskConical,
  },
];

export function QuickActionCenter() {
  return (
    <PanelCard
      title="Quick Action Center"
      subtitle="Navigate directly to core security modules"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <motion.div key={action.title} whileHover={{ y: -2 }}>
              <Link
                href={action.href}
                className="group flex items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#080D17]/80 p-3.5 transition-all hover:border-cyan-500/35 hover:bg-slate-800/50"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0C121E] text-cyan-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300">
                      {action.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {action.description}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-400" />
              </Link>
            </motion.div>
          );
        })}
      </div>
    </PanelCard>
  );
}
