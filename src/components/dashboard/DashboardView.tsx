"use client";

import { useEffect, useState } from "react";
import { Activity, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { DashboardHero } from "./DashboardHero";
import { StatCard } from "./StatCard";
import { SecurityChart } from "@/components/charts/SecurityChart";
import { ThreatOverview } from "./ThreatOverview";
import { ActivityTable } from "./ActivityTable";
import { QuickActionCenter } from "./QuickActionCard";
import { SystemHealth } from "./SystemHealth";
import { DEMO_SECURITY_SCANS } from "@/mock-data/demoData";
import { api, getToken, type AnalyticsResponse, type HealthResponse } from "@/services/api";

export function DashboardView() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [realMode, setRealMode] = useState(false);

  useEffect(() => {
    (async () => {
      try { setHealth(await api.health()); } catch {}
      if (getToken()) {
        try {
          const a = await api.analytics();
          setAnalytics(a);
          setRealMode(true);
        } catch { /* not signed in / api error */ }
      }
    })();
  }, []);

  const demoTotal = DEMO_SECURITY_SCANS.length;
  const demoThreats = DEMO_SECURITY_SCANS.filter((s) => s.action === "BLOCK" || s.action === "REVIEW").length;
  const demoProtected = DEMO_SECURITY_SCANS.filter((s) => s.action === "ALLOW").length;

  const totalScans = realMode && analytics ? analytics.total_scans : demoTotal;
  const threatsDetected = realMode && analytics ? (analytics.blocked + analytics.warned + analytics.redacted) : demoThreats;
  const protectedPrompts = realMode && analytics ? analytics.allowed : demoProtected;
  const score = realMode && analytics && analytics.total_scans > 0
    ? Math.max(0, 100 - Math.round(analytics.average_risk_score))
    : 88;

  return (
    <div className="space-y-6">
      <div className={`rounded-xl border px-4 py-3 text-sm ${health ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-200" : "border-amber-500/20 bg-amber-500/5 text-amber-200"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Backend: {health ? `${health.status} (${health.service})` : "not reachable"} 
            {health?.checks?.ollama ? ` | Ollama: ${health.checks.ollama.status} (${health.checks.ollama.model || "no model"})` : ""}
          </span>
          <span className="text-xs opacity-80">{realMode ? "Dashboard metrics: live backend data" : "Sign in + run scans to populate live metrics"}</span>
        </div>
      </div>

      <DashboardHero />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Scans"
          value={totalScans}
          description={realMode ? "Real scans from database" : "No live data yet"}
          trend={realMode ? "Live" : "Awaiting data"}
          trendPositive
          accent="cyan"
          icon={<Activity className="h-4 w-4 text-cyan-400" />}
        />
        <StatCard
          title="Threats Detected"
          value={threatsDetected}
          description={realMode ? "Blocked/warned/redacted scans" : "No live data yet"}
          trend={realMode ? "Live" : "Awaiting data"}
          trendPositive={false}
          accent="red"
          icon={<ShieldAlert className="h-4 w-4 text-red-400" />}
        />
        <StatCard
          title="Protected Prompts"
          value={protectedPrompts}
          description={realMode ? "Allowed scans" : "No live data yet"}
          trend={realMode ? "Live" : "Awaiting data"}
          trendPositive
          accent="green"
          icon={<ShieldCheck className="h-4 w-4 text-emerald-400" />}
        />
        <StatCard
          title="Security Score"
          value={`${score} / 100`}
          description={realMode ? "Derived from avg risk score" : "No live data yet"}
          trend={realMode ? "Live" : "Awaiting data"}
          trendPositive
          accent="violet"
          icon={<Sparkles className="h-4 w-4 text-indigo-400" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SecurityChart />
        </div>
        <div>
          <ThreatOverview />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ActivityTable />
        </div>
        <div>
          <SystemHealth />
        </div>
      </div>

      <QuickActionCenter />
    </div>
  );
}

