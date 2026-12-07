"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ScanSearch, ShieldCheck, Terminal } from "lucide-react";
import { StatusIndicator } from "@/components/shared/StatusIndicator";

export function DashboardHero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0C121E] via-[#0A101C] to-[#111528] p-6 shadow-xl shadow-black/30 sm:p-8"
    >
      <div
        className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full bg-cyan-500/[0.07] blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-indigo-500/[0.07] blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <div className="mb-3 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5">
              <StatusIndicator status="ONLINE" label="LIVE ENGINE" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-800/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
              Input & Output Guardrails
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
            Welcome to PromptShield AI
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
            Your intelligent layer of AI prompt security and protection.
          </p>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-400">
            Inspect incoming prompts, evaluate risk scores, enforce policy
            decisions (<span className="font-medium text-emerald-400">ALLOW</span>{" "}
            / <span className="font-medium text-amber-400">REVIEW</span> /{" "}
            <span className="font-medium text-red-400">BLOCK</span>), and monitor
            LLM responses from a unified enterprise console.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/scanner"
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-sm transition-all hover:bg-cyan-300"
          >
            <ScanSearch className="h-4 w-4" />
            Start New Scan
          </Link>
          <Link
            href="/playground"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-xs font-semibold text-slate-100 transition-all hover:border-slate-600 hover:bg-slate-800"
          >
            <Terminal className="h-4 w-4 text-cyan-400" />
            Open AI Playground
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
