import type { ComponentProps } from "react";
import { cn } from "@/lib/utils.ts";

// A line of fields and buttons, each as wide as it needs, that wraps when the line is full.
export function Toolbar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-3 *:data-[slot=field]:w-auto *:data-[slot=field]:gap-1.5 *:data-[orientation=horizontal]:min-h-8",
        className,
      )}
      {...props}
    />
  );
}
