import { ChevronRightIcon } from "lucide-react";
import { useRef, useState } from "react";
import { ButtonLink } from "@/components/button-link.tsx";
import { RangeToggle } from "@/components/range-toggle.tsx";
import {
  SummaryCard,
  SummaryChart,
  SummaryRow,
  SummaryRows,
} from "@/components/summary-card.tsx";
import { firstDay, today } from "../dates.ts";
import { formatMonth, formatMonthName, formatWholeEuros } from "../format.ts";
import { colors } from "./month-chart.tsx";
import {
  mean,
  type SavingsMonth,
  useMonthlySavings,
} from "./monthly-savings.ts";
import { SavingsCardPlot } from "./savings-card-plot.tsx";

const periods = [
  ["This month", "this"],
  ["Last month", "last"],
  ["6 months", "six"],
] as const;

// One of the periods above, or a month picked in the chart.
type Period = (typeof periods)[number][1] | { month: string };

// The months a period covers. The six are full ones, so without the current month.
function monthsIn(
  period: Period,
  months: readonly SavingsMonth[],
): readonly SavingsMonth[] {
  if (typeof period === "object") {
    return months.filter(({ month }) => month === period.month);
  }
  const full = months.slice(0, -1);
  if (period === "this" || full.length === 0) return months.slice(-1);
  return full.slice(period === "last" ? -1 : -6);
}

// What was saved, earned and spent in a month or on average over six, above a chart of every month
// that's for seeing trends and picking a month.
export function SavingsCard() {
  const months = useMonthlySavings();
  const [period, setPeriod] = useState<Period>("last");
  const chart = useRef<HTMLDivElement>(null);

  const picked = monthsIn(period, months);
  const earned = mean(picked.map((month) => month.earned));
  const spent = mean(picked.map((month) => month.spent));

  return (
    <SummaryCard
      title="Savings"
      value={formatWholeEuros(earned - spent)}
      note={describe(picked, earned, spent)}
      action={
        <ButtonLink
          variant="ghost"
          size="icon-sm"
          to="/finance/savings"
          aria-label="Open savings"
        >
          <ChevronRightIcon />
        </ButtonLink>
      }
    >
      <SummaryRows>
        <RangeToggle
          ranges={periods}
          // A month picked in the chart can be one of the periods too.
          active={
            periods.find(([, value]) =>
              sameMonths(monthsIn(value, months), picked),
            )?.[1]
          }
          onPick={(value) => {
            setPeriod(value);
            chart.current?.scrollTo({
              left: chart.current.scrollWidth,
              behavior: "smooth",
            });
          }}
          className="mb-0.5 w-full"
        />
        <SummaryRow
          label="Earned"
          color={colors.in}
          value={formatWholeEuros(earned)}
        />
        <SummaryRow
          label="Spent"
          color={colors.out}
          value={formatWholeEuros(spent)}
        />
      </SummaryRows>
      <SummaryChart>
        <SavingsCardPlot
          scrollRef={chart}
          months={months}
          picked={picked}
          onPick={(month) => setPeriod({ month })}
        />
      </SummaryChart>
    </SummaryCard>
  );
}

const sameMonths = (
  a: readonly SavingsMonth[],
  b: readonly SavingsMonth[],
): boolean => a.length === b.length && a[0]?.month === b[0]?.month;

// Such as "in November, 29% of income".
function describe(
  picked: readonly SavingsMonth[],
  earned: number,
  spent: number,
): string {
  const [first] = picked;
  if (!first) return "";
  const date = firstDay(first.month);
  const when =
    picked.length > 1
      ? "a month on average"
      : first.month.slice(0, 4) === today().slice(0, 4)
        ? `in ${formatMonthName(date)}`
        : `in ${formatMonth(date)}`;
  if (first.current) return `${when} so far`;
  const share = Math.round(((earned - spent) / earned) * 100);
  return share >= 0 ? `${when}, ${share}% of income` : when;
}
