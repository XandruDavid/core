import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

// The space a chart in a ScrollChart leaves around its plot, in pixels: at the bottom for the
// labels under it.
export const scrollChartMargin = { top: 8, right: 0, bottom: 22, left: 0 };

interface Size {
  width: number;
  height: number;
}

// A chart that's wider than its place and scrolls sideways, starting at its end. The labels of its
// vertical axis stay in view beside it.
export function ScrollChart({
  scrollRef,
  screens,
  range: [low, high],
  labels,
  onScroll,
  children,
}: {
  scrollRef?: RefObject<HTMLDivElement | null>;
  // How many times as wide as its place the chart is.
  screens: number;
  // The values at the bottom and the top of the plot.
  range: readonly [low: number, high: number];
  labels: readonly (readonly [label: string, value: number])[];
  // Called with how much of the chart is hidden after what's in view, in screens.
  onScroll?: (after: number) => void;
  children: (size: Size) => ReactNode;
}) {
  const own = useRef<HTMLDivElement>(null);
  const ref = scrollRef ?? own;
  const [place, setPlace] = useState<Size | null>(null);
  const after = useRef(0);
  const drag = useDragScroll(ref);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setPlace({ width: element.clientWidth, height: element.clientHeight }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  // Keeps the same part in view when the place's size changes, at first the end.
  useLayoutEffect(() => {
    if (!place || !ref.current) return;
    ref.current.scrollLeft = (screens - 1 - after.current) * place.width;
  }, [ref, place, screens]);

  const { top, bottom } = scrollChartMargin;
  const plotHeight = (place?.height ?? 0) - top - bottom;

  return (
    <div className="flex min-w-0 flex-1">
      <div
        ref={ref}
        className="no-scrollbar min-w-0 flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain select-none"
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => {
          after.current = Math.max(0, screens - 1 - scrollLeft / clientWidth);
          onScroll?.(after.current);
        }}
        {...drag}
      >
        {place && (
          <div className="relative" style={{ width: screens * place.width }}>
            {children({ width: screens * place.width, height: place.height })}
          </div>
        )}
      </div>
      <div className="relative w-11 text-[0.6875rem] text-muted-foreground tabular-nums">
        {place &&
          labels.map(([label, value]) => (
            <span
              key={label}
              className="absolute right-3 -translate-y-1/2 transition-[top] duration-300"
              style={{
                top: top + ((high - value) / (high - low)) * plotHeight,
              }}
            >
              {label}
            </span>
          ))}
      </div>
    </div>
  );
}

// Lets a mouse drag the content; trackpads and fingers scroll it by themselves.
function useDragScroll(ref: RefObject<HTMLDivElement | null>) {
  const start = useRef({ x: 0, scrollLeft: 0 });
  const dragged = useRef(false);
  return {
    onPointerDown: ({ clientX }: PointerEvent) => {
      dragged.current = false;
      start.current = {
        x: clientX,
        scrollLeft: ref.current?.scrollLeft ?? 0,
      };
    },
    onPointerMove: (event: PointerEvent) => {
      const { clientX, buttons, pointerType, pointerId } = event;
      if (buttons !== 1 || pointerType !== "mouse" || !ref.current) return;
      const moved = clientX - start.current.x;
      if (!dragged.current && Math.abs(moved) > 4) {
        dragged.current = true;
        // Goes on when the pointer leaves the chart.
        ref.current.setPointerCapture(pointerId);
      }
      if (dragged.current) {
        ref.current.scrollLeft = start.current.scrollLeft - moved;
      }
    },
    // Letting go after dragging isn't a click on what's under the pointer.
    onClickCapture: (event: { stopPropagation: () => void }) => {
      if (dragged.current) event.stopPropagation();
    },
  };
}

// A button over each of a chart's equally wide columns, labelled under the plot. The arrow keys
// move between them.
export function ChartColumns({
  columns,
  picked,
  onPick,
}: {
  columns: readonly { id: string; label: string; description: string }[];
  picked: ReadonlySet<string>;
  onPick: (id: string) => void;
}) {
  const tabStop = columns.findLast(({ id }) => picked.has(id))?.id;
  return (
    <div
      className="absolute inset-0 flex"
      onKeyDown={({ key, target }) => {
        if (!(target instanceof HTMLElement)) return;
        const next =
          key === "ArrowLeft"
            ? target.previousElementSibling
            : key === "ArrowRight"
              ? target.nextElementSibling
              : null;
        if (next instanceof HTMLElement) next.focus();
      }}
    >
      {columns.map(({ id, label, description }) => (
        <button
          key={id}
          type="button"
          aria-label={description}
          aria-pressed={picked.has(id)}
          tabIndex={id === tabStop ? 0 : -1}
          className="flex min-w-0 flex-1 cursor-pointer items-end justify-center rounded-lg pb-1 text-[0.6875rem]/4 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:text-money-in"
          onClick={() => onPick(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
