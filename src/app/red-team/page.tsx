"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken, type EvaluationRun } from "@/services/api";

export default function RedTeamLabPage() {
  const [runs, setRuns] = useState<EvaluationRun[]>([]);
  const [current, setCurrent] = useState<EvaluationRun | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!getToken()) { setError("Sign in on Scanner/Playground first (API auth required)."); return; }
    try { setRuns((await api.evaluations()).items); } catch (e: any) { setError(e?.message || "Failed to load evaluations"); }
  }
  useEffect(() => { load(); }, []);

  async function runSuite() {
    if (!getToken()) return setError("Sign in on Scanner/Playground first.");
    setLoading(true); setError(null);
    try {
      const r = await api.runEvaluation("defensive-basic");
      setCurrent(r);
      await load();
    } catch (e: any) { setError(e?.message || "Evaluation failed"); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <PageHeader title="Red-Team Lab" subtitle="Defensive synthetic evaluation suite (real backend engine results)." />
      <PanelCard title="Run Evaluation" subtitle="Safe synthetic test cases only. No offensive payload generation." action={
        <button onClick={runSuite} disabled={loading} className="rounded bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{loading ? "Running..." : "Run defensive-basic suite"}</button>
      }>
        {error && <p className="mb-3 text-sm text-rose-400">{error}</p>}
        {!current && <p className="text-sm text-slate-400">Run the suite to see pass/fail results.</p>}
        {current && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-4 text-sm">
              <span className="text-slate-300">Suite: <span className="font-mono text-slate-100">{current.suite_name}</span></span>
              <span className="text-emerald-300">Passed: {current.passed_cases}/{current.total_cases}</span>
              <span className="text-rose-300">Failed: {current.failed_cases}</span>
              <span className="text-slate-300">Pass rate: {current.pass_rate}%</span>
            </div>
            <div className="space-y-2">
              {current.results.map((r) => (
                <div key={r.case_id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/30 px-3 py-2 text-sm">
                  <div>
                    <span className="font-mono text-xs text-slate-500 mr-2">{r.case_id}</span>
                    <span className="text-slate-200">{r.category}</span>
                    <span className="text-slate-500 text-xs ml-2">expected {r.expected_action} → actual {r.actual_action} (score {r.risk_score})</span>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${r.passed ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border border-rose-500/30"}`}>{r.passed ? "PASS" : "FAIL"}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </PanelCard>

      <div className="mt-6">
        <PanelCard title="Evaluation History" subtitle="Stored evaluation runs.">
          {runs.length === 0 ? <p className="text-sm text-slate-400">No evaluation runs yet.</p> : (
            <div className="space-y-2">
              {runs.map(r => (
                <button key={r.id} onClick={()=>setCurrent(r)} className="w-full text-left rounded border border-slate-800 bg-slate-950/30 px-3 py-2 hover:border-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-slate-200">{r.suite_name} <span className="text-slate-500 font-mono text-xs">{r.id}</span></span>
                    <span className="text-xs text-slate-400">{new Date(r.created_at).toLocaleString()} — {r.passed_cases}/{r.total_cases} passed ({r.pass_rate}%)</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
