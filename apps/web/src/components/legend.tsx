import { type ComponentProps, type ReactNode, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Label } from "@/components/ui/label.tsx";

// What a chart's colours stand for, optionally under a name for the group.
export function Legend({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
      {label && <span className="text-muted-foreground">{label}</span>}
      {children}
    </div>
  );
}

export function LegendItem({
  color,
  mark = "bar",
  children,
}: {
  color: string;
  mark?: "bar" | "outline" | "line";
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5">
      {mark === "line" ? (
        <span className="h-0.5 w-3" style={{ background: color }} />
      ) : (
        <span
          className="size-3 rounded-xs border"
          style={{
            borderColor: color,
            background: mark === "bar" ? color : undefined,
          }}
        />
      )}
      {children}
    </span>
  );
}

// A legend item that shows or hides what it stands for.
export function LegendToggle({
  color,
  checked,
  children,
  ...props
}: Omit<ComponentProps<typeof Checkbox>, "id" | "style"> & { color: string }) {
  const id = useId();
  return (
    <span className="flex items-center gap-1.5">
      <Checkbox
        id={id}
        checked={checked}
        style={checked ? { background: color, borderColor: color } : undefined}
        {...props}
      />
      <Label htmlFor={id} className="font-normal">
        {children}
      </Label>
    </span>
  );
}

export function LegendNote({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}
