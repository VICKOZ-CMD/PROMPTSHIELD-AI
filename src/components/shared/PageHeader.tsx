import type { ReactNode } from "react";
import { StatusIndicator } from "./StatusIndicator";

interface PageHeaderProps {
  title: string;
  subtitle: string;
  isDemo?: boolean;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  isDemo = true,
  actions,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
            {title}
          </h1>
          {isDemo && (
            <span className="inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5">
              <StatusIndicator status="DEMO" label="DEMO MODE" />
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
