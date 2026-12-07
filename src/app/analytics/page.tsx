"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken, type AnalyticsResponse, type ScanListItem } from "@/services/api";

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!getToken()) { setError("Sign in on Scanner/Playground first (API auth required)."); return; }
      try {
        const [a, s] = await Promise.all([api.analytics(), api.listScans({ limit: 20 })]);
        setAnalytics(a);
        setScans(s.items);
      } catch (e: any) { setError(e?.message || "Failed to load analytics"); }
    })();
  }, []);

  function exportCsv() {
    const header = ["scan_id","timestamp","action","risk_level","risk_score","top_category","prompt_preview"];
    const rows = scans.map(s => [s.scan_id, s.timestamp, s.action, s.risk_level, String(s.risk_score), s.top_category || "", s.prompt_preview.replaceAll('"','""')]);
    const csv = [header.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "promptshield-scans.csv"; a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader title="Analytics & Reports" subtitle="Real metrics from stored scan records." />
      {error && <div className="mb-4 rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Total Scans", analytics?.total_scans ?? "—"],
          ["Allowed", analytics?.allowed ?? "—"],
          ["Warned", analytics?.warned ?? "—"],
          ["Redacted", analytics?.redacted ?? "—"],
          ["Blocked", analytics?.blocked ?? "—"],
        ].map(([label, value]) => (
          <PanelCard key={String(label)} className="p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-100">{value}</p>
          </PanelCard>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <PanelCard title="Risk Distribution" subtitle="By risk level (real DB counts).">
          {!analytics ? <p className="text-sm text-slate-400">No data.</p> : (
            <div className="space-y-2">
              {Object.entries(analytics.by_risk_level).length === 0 && <p className="text-sm text-slate-400">No scans yet.</p>}
              {Object.entries(analytics.by_risk_level).map(([k,v]) => (
                <div key={k} className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2 text-sm">
                  <span className="text-slate-300">{k}</span><span className="font-mono text-slate-200">{v}</span>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
        <PanelCard title="Threat Categories" subtitle="By detected top category.">
          {!analytics ? <p className="text-sm text-slate-400">No data.</p> : (
            <div className="space-y-2">
              {Object.entries(analytics.by_category).length === 0 && <p className="text-sm text-slate-400">No threat categories yet.</p>}
              {Object.entries(analytics.by_category).map(([k,v]) => (
                <div key={k} className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2 text-sm">
                  <span className="text-slate-300">{k.replace(/_/g," ")}</span><span className="font-mono text-slate-200">{v}</span>
                </div>
              ))}
              <div className="pt-2 text-xs text-slate-500">Average risk score: {analytics.average_risk_score}</div>
            </div>
          )}
        </PanelCard>
      </div>

      <div className="mt-6">
        <PanelCard title="Scan History" subtitle="Recent stored scans." action={<button onClick={exportCsv} className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800">Export CSV</button>}>
          {scans.length === 0 ? <p className="text-sm text-slate-400">No scans to display.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500"><tr className="border-b border-slate-800"><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Risk</th><th className="py-2 pr-3">Category</th><th className="py-2">Preview</th></tr></thead>
                <tbody>
                  {scans.map(s => (
                    <tr key={s.scan_id} className="border-b border-slate-900/80 text-slate-300">
                      <td className="py-2 pr-3 text-xs text-slate-400">{new Date(s.timestamp).toLocaleString()}</td>
                      <td className="py-2 pr-3">{s.action}</td>
                      <td className="py-2 pr-3">{s.risk_level} ({s.risk_score})</td>
                      <td className="py-2 pr-3 text-xs">{s.top_category || "none"}</td>
                      <td className="py-2 text-xs text-slate-400">{s.prompt_preview}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
