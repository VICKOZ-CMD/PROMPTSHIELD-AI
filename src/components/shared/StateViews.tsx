import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingState({ label = "Loading telemetry..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-cyan-400" aria-hidden="true" />
      <p className="font-mono-tech text-xs tracking-wider uppercase">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700/80 bg-[#080D17]/80 px-4 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#0C121E] text-slate-400">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-1 text-sm font-medium text-slate-200">{title}</h3>
      <p className="max-w-sm text-xs leading-relaxed text-slate-400">
        {description}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Telemetry Unavailable",
  description = "Unable to retrieve security data. Please retry.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-10 text-center"
    >
      <AlertTriangle className="h-6 w-6 text-red-400" aria-hidden="true" />
      <h3 className="text-sm font-medium text-red-300">{title}</h3>
      <p className="max-w-sm text-xs text-slate-400">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-mono-tech text-xs text-red-200 transition-colors hover:bg-red-500/20"
        >
          Retry
        </button>
      )}
    </div>
  );
}
