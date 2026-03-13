import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function ConnectionPulse({ active, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          active ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(74,222,128,0.25)] animate-pulse" : "bg-red-500"
        )}
      />
      <span className={cn("text-xs font-mono", active ? "text-emerald-400" : "text-red-400")}>
        {active ? "LIVE" : "OFFLINE"}
      </span>
    </span>
  );
}
