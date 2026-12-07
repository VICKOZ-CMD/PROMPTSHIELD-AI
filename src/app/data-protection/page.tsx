"use client";

import { useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { PanelCard } from "@/components/shared/PanelCard";
import { api, getToken } from "@/services/api";

export default function DataProtectionPage() {
  const [text, setText] = useState("Contact John at john.doe@example.com, SSN 123-45-6789, card 4111 1111 1111 1111, api_key=sk-THISISFAKESECRET1234567890.");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    if (!getToken()) return setError("Sign in on Scanner/Playground first (API auth required).");
    if (!text.trim()) return setError("Enter text to redact.");
    setLoading(true); setError(null);
    try { setResult(await api.redact(text)); }
    catch (e: any) { setError(e?.message || "Redaction failed"); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <PageHeader title="Data Protection & Privacy" subtitle="Detect and redact PII/secrets using the backend security engine." />
      <div className="grid gap-6 xl:grid-cols-2">
        <PanelCard title="Input Text" subtitle="Paste text containing sensitive data (synthetic/test data only).">
          <textarea value={text} onChange={e=>setText(e.target.value)} rows={12} className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 outline-none focus:border-cyan-500" />
          {error && <p className="mt-2 text-sm text-rose-400">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button onClick={run} disabled={loading} className="rounded bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{loading ? "Redacting..." : "Redact Sensitive Data"}</button>
            <button onClick={()=>{setText(""); setResult(null);}} className="rounded border border-slate-700 px-4 py-2 text-sm text-slate-300">Clear</button>
          </div>
        </PanelCard>
        <PanelCard title="Redacted Output" subtitle="Masked output safe for forwarding/logging.">
          {!result ? <p className="text-sm text-slate-400">Run redaction to see results.</p> : (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">Applied: <span className={result.applied?"text-emerald-300":"text-slate-300"}>{String(result.applied)}</span> | Findings: {result.findings_count}</div>
              <pre className="whitespace-pre-wrap rounded border border-slate-800 bg-slate-950/50 p-3 text-sm text-slate-200">{result.redacted_text}</pre>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 mb-2">Detected items</p>
                {result.items?.length ? (
                  <ul className="space-y-1 text-xs text-slate-300">
                    {result.items.map((it:any, i:number) => <li key={i} className="rounded border border-slate-800 bg-slate-950/30 px-2 py-1 font-mono">{it.label} ({it.type}) → {it.replacement}</li>)}
                  </ul>
                ) : <p className="text-sm text-slate-400">No sensitive items detected.</p>}
              </div>
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
