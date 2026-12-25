import { useLiveQuery } from "@tanstack/react-db";
import { Page } from "@/components/page.tsx";
import { SummaryCards } from "@/components/summary-card.tsx";
import { parseDay } from "../finance/dates.ts";
import { formatDay } from "../finance/format.ts";
import { NetWorthCard } from "../finance/net-worth/net-worth-card.tsx";
import { SavingsCard } from "../finance/savings/savings-card.tsx";
import { transactions } from "../finance/transactions/transactions.collection.ts";

export function HomePage() {
  const { data: latest } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .orderBy(({ transaction }) => transaction.date, "desc")
      .limit(1),
  );
  const [last] = latest;

  return (
    <Page
      title="Home"
      actions={
        // Imports lag behind, so it says how current the numbers are.
        last && `Transactions up to ${formatDay(new Date(parseDay(last.date)))}`
      }
    >
      <SummaryCards>
        <NetWorthCard />
        <SavingsCard />
      </SummaryCards>
    </Page>
  );
}
