import { cn } from "@/utils/cn";

type StatusVariant =
  | "CONNECTED"
  | "DEGRADED"
  | "DISCONNECTED"
  | "ONLINE"
  | "DEMO"
  | "ACTIVE"
  | "MITIGATED"
  | "INVESTIGATING"
  | "RESOLVED";

interface StatusIndicatorProps {
  status: StatusVariant;
  label?: string;
  className?: string;
}

const STATUS_STYLES: Record<StatusVariant, { dot: string; text: string }> = {
  CONNECTED: { dot: "bg-emerald-400", text: "text-emerald-400" },
  ONLINE: { dot: "bg-emerald-400", text: "text-emerald-400" },
  MITIGATED: { dot: "bg-emerald-400", text: "text-emerald-400" },
  RESOLVED: { dot: "bg-cyan-400", text: "text-cyan-400" },
  DEGRADED: { dot: "bg-amber-400", text: "text-amber-400" },
  INVESTIGATING: { dot: "bg-amber-400", text: "text-amber-400" },
  DEMO: { dot: "bg-cyan-400", text: "text-cyan-300" },
  ACTIVE: { dot: "bg-red-400", text: "text-red-400" },
  DISCONNECTED: { dot: "bg-red-400", text: "text-red-400" },
};

export function StatusIndicator({
  status,
  label,
  className,
}: StatusIndicatorProps) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-mono-tech text-[11px] font-medium tracking-wide uppercase",
        style.text,
        className
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", style.dot)}
        aria-hidden="true"
      />
      <span>{label ?? status}</span>
    </span>
  );
}
