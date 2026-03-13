import * as React from "react";
import { cn } from "@/lib/utils";

const Label = React.forwardRef(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-[11px] font-mono uppercase tracking-wider text-slate-500 block mb-2",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export { Label };
