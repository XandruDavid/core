import { useState } from "react";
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
  return (
    <div>
      {ranges.map(([key, months]) => {
        const range = rangeWindow(months, extent);
        return (
          <button
            key={key}
            type="button"
            disabled={sameWindow(range, window)}
            onClick={() => onChange(range)}
          >
            {key}
          </button>
        );
      })}{" "}
      <DateField
        label="From"
        value={window.from}
        extent={extent}
        onChange={(from) => onChange({ from, to: window.to })}
      />{" "}
      <DateField
        label="to"
        value={window.to - day}
        extent={extent}
        onChange={(last) => onChange({ from: window.from, to: last + day })}
      />
    </div>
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
  const [draft, setDraft] = useState<string | null>(null);
  const last = extent.to - day;
  return (
    <label>
      {label}{" "}
      <input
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
    </label>
  );
}
