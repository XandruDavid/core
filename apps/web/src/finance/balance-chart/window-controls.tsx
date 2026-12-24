import { useId, useState } from "react";
import { Toolbar } from "@/components/toolbar.tsx";
import { Field, FieldLabel } from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { ranges, rangeWindow } from "./chart-view.ts";
import {
  day,
  isoDay,
  parseDay,
  sameWindow,
  type TimeWindow,
} from "./time-window.ts";

// Picks the window the chart shows: a button per range, and from/to dates.
export function WindowControls({
  window,
  extent,
  onChange,
}: {
  window: TimeWindow;
  extent: TimeWindow;
  onChange: (window: TimeWindow) => void;
}) {
  const active = ranges.find(([, months]) =>
    sameWindow(rangeWindow(months, extent), window),
  );
  return (
    <Toolbar>
      <ToggleGroup
        aria-label="Range"
        variant="outline"
        spacing={0}
        value={active ? [active[0]] : []}
      >
        {ranges.map(([key, months]) => (
          <ToggleGroupItem
            key={key}
            value={key}
            onClick={() => onChange(rangeWindow(months, extent))}
          >
            {key}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <DateField
        label="From"
        value={window.from}
        extent={extent}
        onChange={(from) => onChange({ from, to: window.to })}
      />
      <DateField
        label="To"
        value={window.to - day}
        extent={extent}
        onChange={(last) => onChange({ from: window.from, to: last + day })}
      />
    </Toolbar>
  );
}

// A date input for a day inside the history. While you type it shows what you typed, so a
// half-typed year like "0002" isn't replaced, and it reports only complete days in the history.
function DateField({
  label,
  value,
  extent,
  onChange,
}: {
  label: string;
  value: number;
  extent: TimeWindow;
  onChange: (time: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const last = extent.to - day;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="date"
        value={draft ?? isoDay(value)}
        min={isoDay(extent.from)}
        max={isoDay(last)}
        onChange={(event) => {
          setDraft(event.target.value);
          const time = parseDay(event.target.value);
          if (time >= extent.from && time <= last) onChange(time);
        }}
        onBlur={() => setDraft(null)}
      />
    </Field>
  );
}
