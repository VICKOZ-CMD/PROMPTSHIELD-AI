"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Search } from "lucide-react";
import { PanelCard } from "@/components/shared/PanelCard";
import { ActionBadge, RiskBadge } from "@/components/shared/RiskBadge";
import { Modal } from "@/components/shared/Modal";
import { EmptyState } from "@/components/shared/StateViews";
import { api, getToken, type ScanListItem } from "@/services/api";
import type { PolicyAction, RiskLevel } from "@/types/security";
import { formatTimestamp } from "@/utils/formatters";

type Row = { id: string; promptName: string; scanType: string; riskScore: number; riskLevel: RiskLevel; action: PolicyAction; threatCategory: string; timestamp: string; latency: number };

export function ActivityTable() {
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState("Loading live scans...");
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<PolicyAction | "ALL">("ALL");
  const [selected, setSelected] = useState<Row | null>(null);

  useEffect(() => {
    (async () => {
      if (!getToken()) { setNote("Sign in to see real scan activity."); return; }
      try {
        const res = await api.listScans({ limit: 20 });
        const mapped: Row[] = res.items.map((s: ScanListItem) => ({
          id: s.scan_id, promptName: s.prompt_preview || "(no preview)", scanType: s.source || "scan",
          riskScore: s.risk_score, riskLevel: s.risk_level, action: s.action,
          threatCategory: s.top_category || "none", timestamp: s.timestamp, latency: 0,
        }));
        setRows(mapped);
        setNote(mapped.length ? "Live scan records from backend." : "No scans yet. Run Scanner/Playground.");
      } catch (e: any) { setNote(e?.message || "Failed to load scans."); }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((scan) => {
      const matchesSearch = !q || scan.id.toLowerCase().includes(q) || scan.promptName.toLowerCase().includes(q) || scan.threatCategory.toLowerCase().includes(q);
      const matchesRisk = riskFilter === "ALL" || scan.riskLevel === riskFilter;
      const matchesStatus = statusFilter === "ALL" || scan.action === statusFilter;
      return matchesSearch && matchesRisk && matchesStatus;
    });
  }, [rows, search, riskFilter, statusFilter]);

  return (
    <>
      <PanelCard title="Recent Security Scans" subtitle="Live scan records from database" action={<span className="font-mono-tech text-[11px] text-slate-400">{filtered.length} rows</span>}>
        <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search scan id, prompt, category..." className="h-9 w-full rounded-lg border border-slate-800 bg-[#080D17] pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none" />
          </label>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as RiskLevel | "ALL")} className="h-9 rounded-lg border border-slate-800 bg-[#080D17] px-2.5 text-xs text-slate-200">
            <option value="ALL">All Risk Levels</option><option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option><option value="CRITICAL">CRITICAL</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as PolicyAction | "ALL")} className="h-9 rounded-lg border border-slate-800 bg-[#080D17] px-2.5 text-xs text-slate-200">
            <option value="ALL">All Actions</option><option value="ALLOW">ALLOW</option><option value="WARN">WARN</option><option value="REDACT">REDACT</option><option value="BLOCK">BLOCK</option>
          </select>
        </div>
        {filtered.length === 0 ? <EmptyState title="No scan records" description={note} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead><tr className="border-b border-slate-800 text-slate-400">
                <th className="px-3 py-2.5 font-medium">Scan ID</th><th className="px-3 py-2.5 font-medium">Prompt</th><th className="px-3 py-2.5 font-medium">Source</th><th className="px-3 py-2.5 font-medium">Risk</th><th className="px-3 py-2.5 font-medium">Action</th><th className="px-3 py-2.5 font-medium">Category</th><th className="px-3 py-2.5 font-medium">Timestamp</th><th className="px-3 py-2.5 font-medium text-right">View</th>
              </tr></thead>
              <tbody>
                {filtered.map((scan) => (
                  <tr key={scan.id} className="border-b border-slate-800/70 text-slate-200 hover:bg-slate-800/25">
                    <td className="px-3 py-3 font-mono-tech text-[11px] text-cyan-300">{scan.id}</td>
                    <td className="max-w-[260px] truncate px-3 py-3 text-slate-100" title={scan.promptName}>{scan.promptName}</td>
                    <td className="px-3 py-3 text-slate-400">{scan.scanType}</td>
                    <td className="px-3 py-3"><RiskBadge level={scan.riskLevel} score={scan.riskScore} /></td>
                    <td className="px-3 py-3"><ActionBadge action={scan.action} /></td>
                    <td className="px-3 py-3 text-slate-300">{scan.threatCategory}</td>
                    <td className="px-3 py-3 text-slate-400">{formatTimestamp(scan.timestamp)}</td>
                    <td className="px-3 py-3 text-right"><button onClick={() => setSelected(scan)} className="inline-flex rounded-md border border-slate-700 p-1.5 text-slate-400 hover:border-slate-600 hover:text-cyan-300" aria-label={`View ${scan.id}`}><Eye className="h-3.5 w-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 text-[11px] text-slate-500">{note}</div>
      </PanelCard>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected ? `Scan Details: ${selected.id}` : "Scan Details"}>
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2"><ActionBadge action={selected.action} /><RiskBadge level={selected.riskLevel} score={selected.riskScore} /></div>
            <div className="rounded-lg border border-slate-800 bg-[#080D17] p-3"><p className="font-mono-tech text-[10px] text-slate-400 uppercase">Prompt Preview</p><p className="mt-1 text-slate-200">{selected.promptName}</p></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-800 bg-[#080D17] p-2.5"><p className="text-slate-400">Category</p><p className="mt-1 text-slate-200">{selected.threatCategory}</p></div>
              <div className="rounded-lg border border-slate-800 bg-[#080D17] p-2.5"><p className="text-slate-400">Source</p><p className="mt-1 text-slate-200">{selected.scanType}</p></div>
            </div>
            <p className="text-[11px] text-slate-400">Timestamp: {formatTimestamp(selected.timestamp)}</p>
          </div>
        )}
      </Modal>
    </>
  );
}
