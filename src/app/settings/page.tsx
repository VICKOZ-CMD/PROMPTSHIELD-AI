"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getApiBaseUrl, getToken, type HealthResponse, type User } from "@/services/api";

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [policyMsg, setPolicyMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState({ allow_max_score: 24, warn_max_score: 49, redact_max_score: 74, block_min_score: 75 });

  useEffect(() => {
    (async () => {
      try { setHealth(await api.health()); } catch (e: any) { setError(e?.message || "Backend unreachable"); }
      if (getToken()) {
        try { setUser(await api.me()); } catch {}
        try {
          const p = await api.getDefaultPolicy();
          const c = p?.config || {};
          setPolicy({
            allow_max_score: Number(c.allow_max_score ?? 24),
            warn_max_score: Number(c.warn_max_score ?? 49),
            redact_max_score: Number(c.redact_max_score ?? 74),
            block_min_score: Number(c.block_min_score ?? 75),
          });
        } catch {}
      }
    })();
  }, []);

  async function savePolicy() {
    if (!getToken()) { setPolicyMsg("Sign in first (Scanner/Playground) to save policy."); return; }
    setSaving(true); setPolicyMsg(null);
    try {
      const res = await api.updateDefaultPolicy(policy);
      const c = res?.config || policy;
      setPolicy({ allow_max_score: c.allow_max_score, warn_max_score: c.warn_max_score, redact_max_score: c.redact_max_score, block_min_score: c.block_min_score });
      setPolicyMsg("Policy saved. Thresholds are now live for new scans.");
    } catch (e: any) {
      setPolicyMsg(e?.message || "Failed to save policy");
    } finally { setSaving(false); }
  }

  function num(key: keyof typeof policy) {
    return {
      value: policy[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPolicy(p => ({ ...p, [key]: Number(e.target.value) })),
    };
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Live environment status and editable active policy thresholds." />
      {error && <div className="mb-4 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">{error}</div>}
      <div className="grid gap-6 xl:grid-cols-2">
        <PanelCard title="Active Policy Thresholds" subtitle="Edit and save. Backend applies these thresholds to new scans immediately.">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-300">allow_max_score
              <input type="number" min={0} max={100} {...num('allow_max_score')} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
            </label>
            <label className="text-xs text-slate-300">warn_max_score
              <input type="number" min={0} max={100} {...num('warn_max_score')} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
            </label>
            <label className="text-xs text-slate-300">redact_max_score
              <input type="number" min={0} max={100} {...num('redact_max_score')} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
            </label>
            <label className="text-xs text-slate-300">block_min_score
              <input type="number" min={0} max={100} {...num('block_min_score')} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">Rule: allow_max &lt;= warn_max &lt; block_min. Deterministic malicious-rule hard blocks still apply for high-confidence injection/jailbreak.</p>
          {policyMsg && <div className="mt-3 rounded border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm text-slate-200">{policyMsg}</div>}
          <div className="mt-4 flex gap-3">
            <button onClick={savePolicy} disabled={saving} className="rounded bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{saving ? "Saving..." : "Save Policy"}</button>
          </div>
        </PanelCard>

        <PanelCard title="Connection & Environment" subtitle="Actual runtime configuration.">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Frontend API base URL</span><span className="font-mono text-slate-200">{getApiBaseUrl()}</span></div>
            <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Backend status</span><span className="text-slate-200">{health?.status || "unreachable"}</span></div>
            <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Database</span><span className="text-slate-200">{String(health?.checks?.database?.status || "unknown")}</span></div>
            <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Ollama</span><span className="text-slate-200">{String(health?.checks?.ollama?.status || "unknown")} ({String(health?.checks?.ollama?.model || "—")})</span></div>
            <p className="text-xs text-slate-500">To change API URL, set <span className="font-mono">NEXT_PUBLIC_API_URL</span> and restart Next.js. Backend secrets stay in backend env (never frontend).</p>
          </div>
          <div className="mt-4 border-t border-slate-800 pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400 mb-2">Account</p>
            {!user ? <p className="text-sm text-slate-400">Not signed in. Use Scanner or Playground to sign in.</p> : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Email</span><span className="text-slate-200">{user.email}</span></div>
                <div className="flex justify-between rounded border border-slate-800 bg-slate-950/30 px-3 py-2"><span className="text-slate-400">Role</span><span className="text-slate-200">{user.role}</span></div>
              </div>
            )}
          </div>
        </PanelCard>
      </div>
    </div>
  );
}
