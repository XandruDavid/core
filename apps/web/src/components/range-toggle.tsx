import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";

// A button per time range a chart can show, given as labels and values. None is pressed when
// `active` isn't one of the values.
export function RangeToggle<T>({
  ranges,
  active,
  onPick,
}: {
  ranges: readonly (readonly [label: string, value: T])[];
  active: T | undefined;
  onPick: (value: T) => void;
}) {
  return (
    <ToggleGroup
      aria-label="Range"
      variant="outline"
      spacing={0}
      value={ranges
        .filter(([, value]) => value === active)
        .map(([label]) => label)}
    >
      {ranges.map(([label, value]) => (
        <ToggleGroupItem
          key={label}
          value={label}
          onClick={() => onPick(value)}
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
