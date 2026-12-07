"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken, type HealthResponse, type ProviderOut } from "@/services/api";

export default function GatewayPage() {
  const [providers, setProviders] = useState<ProviderOut[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try { setHealth(await api.health()); } catch (e: any) { setError(e?.message || "Health check failed"); }
      if (!getToken()) return;
      try { setProviders(await api.providers()); } catch (e: any) { setError(e?.message || "Failed to load providers (sign in may be required)"); }
    })();
  }, []);

  return (
    <div>
      <PageHeader title="Model Gateway" subtitle="Backend-managed model/provider status. Ollama is never exposed to the browser." />
      {error && <div className="mb-4 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">{error}</div>}
      <div className="grid gap-6 xl:grid-cols-2">
        <PanelCard title="Ollama / Provider Status" subtitle="Real status from backend health endpoint.">
          {!health ? <p className="text-sm text-slate-400">Loading health...</p> : (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Backend</span><span className="text-slate-200">{health.status} ({health.service})</span></div>
              <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Ollama reachable</span><span className="text-slate-200">{String(health.checks?.ollama?.status || "unknown")}</span></div>
              <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Configured model</span><span className="font-mono text-slate-200">{String(health.checks?.ollama?.model || "—")}</span></div>
              <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Detail</span><span className="text-slate-200">{String(health.checks?.ollama?.detail || "—")}</span></div>
              <p className="text-xs text-slate-500 mt-2">Note: LLM analysis is supplementary only. Deterministic security engine remains authoritative.</p>
            </div>
          )}
        </PanelCard>
        <PanelCard title="Configured Providers" subtitle="From /api/providers (auth required).">
          {providers.length === 0 ? <p className="text-sm text-slate-400">No provider data loaded. Sign in on Scanner/Playground, then refresh.</p> : (
            <div className="space-y-3">
              {providers.map(p => (
                <div key={p.id} className="rounded border border-slate-800 bg-slate-950/30 p-3 text-sm">
                  <div className="flex items-center justify-between"><span className="font-medium text-slate-100">{p.name}</span><span className="text-xs text-slate-400">{p.enabled ? "enabled" : "disabled"}</span></div>
                  <div className="mt-1 text-xs text-slate-400">Provider: {p.provider} | Model: <span className="font-mono text-slate-300">{p.model || "—"}</span></div>
                  <div className="mt-1 text-xs text-slate-500">Base URL: {p.base_url || "—"}</div>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
