"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken, type ScanListItem } from "@/services/api";
import type { TimeRange } from "@/types/security";
import { cn } from "@/utils/cn";

const TIME_RANGES: Array<{ id: TimeRange; label: string }> = [
  { id: "24H", label: "24 Hours" },
  { id: "7D", label: "7 Days" },
  { id: "30D", label: "30 Days" },
];

type Point = { label: string; scans: number; threats: number; protected: number };

function bucket(scans: ScanListItem[], range: TimeRange): Point[] {
  const now = new Date();
  if (range === "24H") {
    const buckets: Point[] = [];
    for (let i = 23; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 3600000);
      const label = `${d.getHours().toString().padStart(2, "0")}:00`;
      buckets.push({ label, scans: 0, threats: 0, protected: 0 });
    }
    for (const s of scans) {
      const d = new Date(s.timestamp);
      const diffH = Math.floor((now.getTime() - d.getTime()) / 3600000);
      if (diffH >= 0 && diffH < 24) {
        const idx = 23 - diffH;
        const b = buckets[idx];
        b.scans += 1;
        if (s.action === "BLOCK" || s.action === "WARN" || s.action === "REDACT") b.threats += 1;
        if (s.action === "ALLOW" || s.action === "REDACT") b.protected += 1;
      }
    }
    return buckets.filter((_, i) => i % 3 === 0 || i === buckets.length - 1); // reduce clutter
  }
  const days = range === "7D" ? 7 : 30;
  const buckets: Point[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    buckets.push({ label, scans: 0, threats: 0, protected: 0 });
  }
  for (const s of scans) {
    const d = new Date(s.timestamp);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    for (let i = 0; i < buckets.length; i++) {
      const bd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i));
      if (bd.getTime() === dayStart) {
        buckets[i].scans += 1;
        if (s.action === "BLOCK" || s.action === "WARN" || s.action === "REDACT") buckets[i].threats += 1;
        if (s.action === "ALLOW" || s.action === "REDACT") buckets[i].protected += 1;
        break;
      }
    }
  }
  return buckets;
}

export function SecurityChart() {
  const [range, setRange] = useState<TimeRange>("7D");
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [note, setNote] = useState("Loading live scan data...");
  const [data, setData] = useState<Point[]>([]);

  useEffect(() => {
    (async () => {
      if (!getToken()) { setNote("Sign in to load real analytics."); return; }
      try {
        const res = await api.listScans({ limit: 100 });
        setScans(res.items);
        setNote(res.items.length ? "Live data from stored scan records." : "No scans yet. Run Scanner/Playground to generate data.");
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to load scans.";
        setNote(msg);
      }
    })();
  }, []);

  useEffect(() => {
    // Compute on client only to avoid prerender time reads.
    setData(bucket(scans, range));
  }, [scans, range]);

  return (
    <PanelCard
      title="Security Analytics"
      subtitle="Real scan activity from backend database (local time buckets)"
      action={
        <div role="group" aria-label="Chart time range" className="inline-flex rounded-lg border border-slate-800 bg-[#080D17] p-0.5">
          {TIME_RANGES.map((item) => (
            <button key={item.id} type="button" onClick={() => setRange(item.id)} className={cn("rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors", range === item.id ? "bg-slate-800 text-cyan-300 shadow-xs" : "text-slate-400 hover:text-slate-200")}>
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      {scans.length === 0 ? <div className="flex h-72 items-center justify-center text-sm text-slate-400">{note}</div> : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="scansGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22D3EE" stopOpacity={0.28} /><stop offset="95%" stopColor="#22D3EE" stopOpacity={0} /></linearGradient>
                <linearGradient id="threatsGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#EF4444" stopOpacity={0.28} /><stop offset="95%" stopColor="#EF4444" stopOpacity={0} /></linearGradient>
                <linearGradient id="protectedGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10B981" stopOpacity={0.22} /><stop offset="95%" stopColor="#10B981" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.08)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="#64748B" tickLine={false} axisLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
              <YAxis stroke="#64748B" tickLine={false} axisLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: "#0C121E", borderColor: "rgba(51, 65, 85, 0.9)", borderRadius: "8px", color: "#F8FAFC", fontSize: "12px" }} />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#94A3B8" }} />
              <Area type="monotone" dataKey="scans" name="Total Scans" stroke="#22D3EE" strokeWidth={2} fillOpacity={1} fill="url(#scansGrad)" />
              <Area type="monotone" dataKey="protected" name="Protected/Allowed" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#protectedGrad)" />
              <Area type="monotone" dataKey="threats" name="Threat Actions" stroke="#EF4444" strokeWidth={2} fillOpacity={1} fill="url(#threatsGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="mt-2 text-[11px] text-slate-500">{note}</div>
    </PanelCard>
  );
}
