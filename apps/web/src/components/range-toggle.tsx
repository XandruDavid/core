import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { cn } from "@/lib/utils.ts";

// A button per time range a chart can show, given as labels and values. None is pressed when
// `active` isn't one of the values.
export function RangeToggle<T>({
  ranges,
  active,
  onPick,
  className,
}: {
  ranges: readonly (readonly [label: string, value: T])[];
  active: T | undefined;
  onPick: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label="Range"
      size="sm"
      spacing={0.5}
      className={cn("rounded-2xl bg-muted p-0.5", className)}
      value={ranges
        .filter(([, value]) => value === active)
        .map(([label]) => label)}
    >
      {ranges.map(([label, value]) => (
        <ToggleGroupItem
          key={label}
          value={label}
          className="flex-1 font-normal text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground dark:aria-pressed:bg-input"
          onClick={() => onPick(value)}
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
