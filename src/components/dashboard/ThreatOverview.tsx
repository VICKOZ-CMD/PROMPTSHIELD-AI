"use client";

import { useEffect, useState } from "react";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken } from "@/services/api";

const LEVEL_COLOR: Record<string, string> = { CRITICAL: "#EF4444", HIGH: "#F97316", MEDIUM: "#F59E0B", LOW: "#10B981" };

export function ThreatOverview() {
  const [rows, setRows] = useState<Array<{ level: string; count: number; percentage: number }>>([]);
  const [total, setTotal] = useState<number>(0);
  const [note, setNote] = useState("Loading live data...");

  useEffect(() => {
    (async () => {
      if (!getToken()) { setNote("Sign in to load real risk distribution."); return; }
      try {
        const a = await api.analytics();
        const totalCount = a.total_scans || 0;
        const levels = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
        const mapped = levels.map((level) => {
          const count = Number((a.by_risk_level as any)?.[level] || 0);
          return { level, count, percentage: totalCount ? Math.round((count / totalCount) * 100) : 0 };
        });
        setRows(mapped);
        setTotal(totalCount);
        setNote(totalCount ? "Live data from scan records." : "No scans yet. Run Scanner/Playground to populate.");
      } catch (e: any) {
        setNote(e?.message || "Failed to load analytics.");
      }
    })();
  }, []);

  return (
    <PanelCard
      title="Threat Overview"
      subtitle="Real risk distribution across stored scans"
      action={<span className="rounded-md border border-slate-800 bg-[#080D17] px-2 py-0.5 font-mono-tech text-[11px] text-cyan-300">{total} SCANS</span>}
    >
      <div className="space-y-4">
        {rows.map((item) => {
          const barColor = LEVEL_COLOR[item.level] ?? "#64748B";
          return (
            <div key={item.level} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: barColor }} aria-hidden="true" />
                  <span className="font-medium text-slate-200">{item.level} Risk</span>
                </div>
                <span className="font-mono-tech text-slate-400">{item.count} ({item.percentage}%)</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/80">
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${item.percentage}%`, backgroundColor: barColor }} />
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-slate-400">{note}</p>}
      </div>
      <div className="mt-5 border-t border-slate-800/80 pt-3 text-[11px] leading-relaxed text-slate-400">
        Status: <span className="font-medium text-emerald-300">Live</span> — {note}
      </div>
    </PanelCard>
  );
}
