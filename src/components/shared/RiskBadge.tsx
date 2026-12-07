import type { PolicyAction, RiskLevel } from "@/types/security";
import { cn } from "@/utils/cn";

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  className?: string;
}

const RISK_STYLES: Record<RiskLevel, string> = {
  LOW: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  MEDIUM: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  HIGH: "border-rose-500/35 bg-rose-500/10 text-rose-400",
  CRITICAL: "border-red-500/45 bg-red-500/15 text-red-400",
};

export function RiskBadge({ level, score, className }: RiskBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono-tech text-[11px] font-medium tracking-wide",
        RISK_STYLES[level],
        className
      )}
    >
      <span>{level}</span>
      {typeof score === "number" && (
        <span className="opacity-75">({score})</span>
      )}
    </span>
  );
}

interface ActionBadgeProps {
  action: PolicyAction;
  className?: string;
}

const ACTION_STYLES: Record<PolicyAction, string> = {
  ALLOW: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  WARN: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  REDACT: "border-indigo-400/35 bg-indigo-500/15 text-indigo-300",
  REVIEW: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  BLOCK: "border-red-500/40 bg-red-500/15 text-red-400",
};

export function ActionBadge({ action, className }: ActionBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 font-mono-tech text-[11px] font-semibold tracking-wide",
        ACTION_STYLES[action],
        className
      )}
    >
      {action}
    </span>
  );
}
