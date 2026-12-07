"use client";

import { useEffect, useState } from "react";
import { PanelCard } from "@/components/shared/PanelCard";
import { api } from "@/services/api";
import { cn } from "@/utils/cn";

type Status = "Connected" | "Demo Mode" | "Not Configured" | "Offline";
const HEALTH_STYLE: Record<Status, { dot: string; badge: string }> = {
  Connected: { dot: "bg-emerald-400", badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" },
  "Demo Mode": { dot: "bg-cyan-400", badge: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300" },
  "Not Configured": { dot: "bg-amber-400", badge: "border-amber-500/30 bg-amber-500/10 text-amber-400" },
  Offline: { dot: "bg-red-400", badge: "border-red-500/35 bg-red-500/10 text-red-400" },
};

export function SystemHealth() {
  const [items, setItems] = useState<Array<{ name: string; detail: string; status: Status }>>([
    { name: "Backend API", detail: "Checking...", status: "Not Configured" },
  ]);

  useEffect(() => {
    (async () => {
      try {
        const h = await api.health();
        const dbOk = h.checks?.database?.status === "ok";
        const ollama = h.checks?.ollama;
        const ollamaOk = ollama?.status === "ok";
        setItems([
          { name: "Backend API", detail: `${h.service} ${h.version}`, status: h.status === "ok" ? "Connected" : "Offline" },
          { name: "Database", detail: String(h.checks?.database?.detail || "unknown"), status: dbOk ? "Connected" : "Offline" },
          { name: "Ollama Provider", detail: `${String(ollama?.status || "unknown")} (${String(ollama?.model || "no model")})`, status: ollamaOk ? "Connected" : "Offline" },
          { name: "Scanner Engine", detail: "Deterministic rules active (authoritative)", status: "Connected" },
        ]);
      } catch (e: any) {
        setItems([{ name: "Backend API", detail: e?.message || "Unreachable", status: "Offline" }]);
      }
    })();
  }, []);

  return (
    <PanelCard title="System Health Monitor" subtitle="Live component connectivity status">
      <div className="space-y-2.5">
        {items.map((service) => {
          const style = HEALTH_STYLE[service.status];
          return (
            <div key={service.name} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#080D17]/80 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-100">{service.name}</p>
                <p className="truncate text-[11px] text-slate-400">{service.detail}</p>
              </div>
              <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono-tech text-[10px] font-medium uppercase", style.badge)}>
                <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
                {service.status}
              </span>
            </div>
          );
        })}
      </div>
    </PanelCard>
  );
}
