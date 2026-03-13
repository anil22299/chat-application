import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold font-mono transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-emerald-500/20 text-emerald-400",
        secondary: "border-white/10 bg-white/5 text-slate-400",
        outline: "border-white/20 text-slate-300",
        alpha: "border-emerald-500/40 bg-emerald-950/50 text-emerald-400",
        beta: "border-blue-500/40 bg-blue-950/50 text-blue-400",
        gamma: "border-violet-500/40 bg-violet-950/50 text-violet-400",
        delta: "border-orange-500/40 bg-orange-950/50 text-orange-400",
        epsilon: "border-cyan-500/40 bg-cyan-950/50 text-cyan-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
