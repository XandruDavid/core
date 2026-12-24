import { type ReactNode, useState } from "react";
import { formatMoney, formatWholeEuros } from "../format.ts";
import { EarnedSpentPlot } from "./earned-spent-plot.tsx";
import { colors } from "./month-chart.tsx";
import {
  mean,
  type SavingsMonth,
  useMonthlySavings,
} from "./monthly-savings.ts";
import { SavingsPlot } from "./savings-plot.tsx";

// Each range and how many full months it shows before the current one.
const ranges = [
  ["1y", 12],
  ["3y", 36],
  ["All", Number.POSITIVE_INFINITY],
] as const;

// What was saved each month, drawn two ways: a bar per month with the average of the last twelve,
// and what was earned and spent with the savings between them. This component is all the rest of
// the app uses of this folder; it reads the transactions, categories and category groups
// collections itself.
export function SavingsChart() {
  const months = useMonthlySavings();
  const [range, setRange] = useState<number>(12);
  const shown = range < months.length ? months.slice(-range - 1) : months;

  return (
    <section>
      <div>
        {ranges.map(([key, count]) => (
          <button
            key={key}
            type="button"
            disabled={range === count}
            onClick={() => setRange(count)}
          >
            {key}
          </button>
        ))}{" "}
        <Summary months={shown} />
      </div>
      <SavingsPlot months={shown} />
      <Legend>
        <LegendItem color={colors.in}>Saved</LegendItem>
        <LegendItem color={colors.out}>Overspent</LegendItem>
        <LegendItem color={colors.line} line>
          Average of 12 months
        </LegendItem>
      </Legend>
      <EarnedSpentPlot months={shown} />
      <Legend>
        <LegendItem color={colors.in}>Earned</LegendItem>
        <LegendItem color={colors.out}>Spent</LegendItem>
        <LegendItem color={colors.out} outline>
          Spent on paying off debt or buying assets
        </LegendItem>
        <LegendItem color={colors.line} line>
          Saved
        </LegendItem>
      </Legend>
    </section>
  );
}

// The full months' average, and the share of their income it is.
function Summary({ months }: { months: readonly SavingsMonth[] }) {
  const full = months.filter(({ current }) => !current);
  if (full.length === 0) return null;
  const saved = mean(full.map((month) => month.saved));
  const income = mean(full.map((month) => month.income));
  return (
    <span title={formatMoney(saved)}>
      <strong>{formatWholeEuros(saved)}</strong> saved a month on average
      {income > 0 && `, ${Math.round((saved / income) * 100)}% of income`}
    </span>
  );
}

function Legend({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0 1rem" }}>
      {children}
      <span>Paler: the month so far</span>
    </div>
  );
}

function LegendItem({
  color,
  line = false,
  outline = false,
  children,
}: {
  color: string;
  line?: boolean;
  outline?: boolean;
  children: string;
}) {
  return (
    <span>
      <span
        style={{
          display: "inline-block",
          boxSizing: "border-box",
          border: `1px solid ${color}`,
          width: 12,
          height: line ? 2 : 12,
          marginRight: 4,
          verticalAlign: "middle",
          background: outline ? "white" : color,
        }}
      />
      {children}
    </span>
  );
}
