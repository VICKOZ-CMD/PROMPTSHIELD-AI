"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { ActionBadge, RiskBadge } from "@/components/shared/RiskBadge";
import { api, getToken, type ThreatOut } from "@/services/api";

type Rule = { id: string; name: string; pattern: string; is_regex: boolean; category: string; severity: string; action: string; enabled: boolean; created_at: string };

export default function ThreatsPage() {
  const [items, setItems] = useState<ThreatOut[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [severity, setSeverity] = useState("");
  const [name, setName] = useState("");
  const [pattern, setPattern] = useState("");
  const [isRegex, setIsRegex] = useState(false);
  const [ruleSeverity, setRuleSeverity] = useState("HIGH");
  const [ruleAction, setRuleAction] = useState("BLOCK");
  const [savingRule, setSavingRule] = useState(false);

  async function load() {
    if (!getToken()) { setError("Sign in on Scanner/Playground first (API auth required)."); return; }
    setLoading(true); setError(null);
    try {
      const [t, r] = await Promise.all([api.threats({ limit: 100, severity: severity || undefined }), api.threatRules()]);
      setItems(t); setRules(r as Rule[]);
    } catch (e: any) { setError(e?.message || "Failed to load threat data"); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [severity]);

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    if (!getToken()) return setRuleError("Sign in first.");
    if (!name.trim() || !pattern.trim()) return setRuleError("Name and pattern/keyword are required.");
    setSavingRule(true); setRuleError(null);
    try {
      await api.createThreatRule({ name: name.trim(), pattern: pattern.trim(), is_regex: isRegex, category: "custom", severity: ruleSeverity, action: ruleAction, enabled: true });
      setName(""); setPattern(""); setIsRegex(false);
      await load();
    } catch (err: any) { setRuleError(err?.message || "Failed to save rule"); }
    finally { setSavingRule(false); }
  }

  async function removeRule(id: string) {
    if (!getToken()) return;
    try { await api.deleteThreatRule(id); await load(); } catch (e: any) { setRuleError(e?.message || "Delete failed"); }
  }

  return (
    <div>
      <PageHeader title="Threat Intelligence" subtitle="Real threat records and custom detection rules (live engine)." />
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <PanelCard title="Custom Threat Rules" subtitle="Add keywords or regex patterns. Saved to backend and applied to live scans immediately.">
          <form onSubmit={addRule} className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/30 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-slate-300">Rule name
                <input value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" placeholder="e.g. Block internal project codename" />
              </label>
              <label className="text-xs text-slate-300">Keyword / Regex pattern
                <input value={pattern} onChange={e=>setPattern(e.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100" placeholder="e.g. project-zeus or (?i)secret-plan" />
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs text-slate-300">Severity
                <select value={ruleSeverity} onChange={e=>setRuleSeverity(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-slate-100">
                  {['LOW','MEDIUM','HIGH','CRITICAL'].map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="text-xs text-slate-300">Action
                <select value={ruleAction} onChange={e=>setRuleAction(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-slate-100">
                  {['WARN','REDACT','BLOCK'].map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 pb-2 text-xs text-slate-300">
                <input type="checkbox" checked={isRegex} onChange={e=>setIsRegex(e.target.checked)} /> Regex
              </label>
              <button disabled={savingRule} className="rounded bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{savingRule ? "Saving..." : "Add Rule"}</button>
            </div>
            {ruleError && <p className="text-xs text-rose-400">{ruleError}</p>}
          </form>

          <div className="mt-4 space-y-2">
            {rules.length === 0 ? <p className="text-sm text-slate-400">No custom rules yet. Add one to trigger live scan detections.</p> : rules.map(r => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/30 px-3 py-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium text-slate-100">{r.name}</span>
                    <span className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">{r.action}</span>
                    <span className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">{r.severity}</span>
                    {r.is_regex && <span className="rounded border border-cyan-500/30 px-1.5 py-0.5 text-[10px] text-cyan-300">regex</span>}
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-400 break-all">{r.pattern}</p>
                </div>
                <button onClick={() => removeRule(r.id)} className="rounded border border-rose-500/30 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/10">Delete</button>
              </div>
            ))}
          </div>
        </PanelCard>

        <PanelCard title="Detected Threat Records" subtitle="Real threat records from stored scan findings." action={
          <select value={severity} onChange={e=>setSeverity(e.target.value)} className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200">
            <option value="">All severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        }>
          {loading && <p className="text-sm text-slate-400">Loading...</p>}
          {error && <p className="text-sm text-rose-400">{error}</p>}
          {!loading && !error && items.length === 0 && <p className="text-sm text-slate-400">No threat records found. Run scans in Scanner/Playground to generate data.</p>}
          <div className="space-y-3 max-h-[720px] overflow-auto pr-1">
            {items.map(t => (
              <div key={t.id} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={t.severity} />
                  <ActionBadge action={t.action} />
                  <span className="text-sm font-medium text-slate-100">{t.title}</span>
                  <span className="text-xs text-slate-500">[{t.category}]</span>
                </div>
                <p className="mt-2 text-sm text-slate-300">{t.description}</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span>{new Date(t.created_at).toLocaleString()}</span>
                  {t.source && <span>Source: {t.source}</span>}
                </div>
                {t.evidence_preview && <p className="mt-2 text-xs text-slate-400"><span className="text-slate-500">Evidence/preview:</span> {t.evidence_preview}</p>}
              </div>
            ))}
          </div>
        </PanelCard>
      </div>
    </div>
  );
}
