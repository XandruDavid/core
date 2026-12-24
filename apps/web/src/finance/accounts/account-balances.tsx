import type { Loan } from "api/finance/accounts/account.contract";
import {
  addMonths,
  remainingPayments,
} from "api/finance/accounts/account-changes.shared";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { today } from "../dates.ts";
import { formatMoney, formatMonth } from "../format.ts";
import { useAccountHistories } from "./account-histories.ts";

// The accounts with their balances today, and the totals over them.
export function AccountBalances() {
  const rows = useAccountHistories();
  const total = (of: typeof rows) =>
    formatMoney(of.reduce((sum, { balance }) => sum + balance, 0));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Account</TableHead>
          <TableHead>Details</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ account, balance }) => (
          <TableRow key={account.id}>
            <TableCell>{account.name}</TableCell>
            <TableCell>
              {[
                !account.onBudget && "Off budget",
                account.closed && "Closed",
                account.loan && stillToPay(account.loan),
              ]
                .filter(Boolean)
                .join(" · ")}
            </TableCell>
            <TableCell className="text-right">{formatMoney(balance)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>On budget</TableCell>
          <TableCell className="text-right">
            {total(rows.filter(({ account }) => account.onBudget))}
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell colSpan={2}>Net worth</TableCell>
          <TableCell className="text-right">{total(rows)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

// The payments a loan still takes, which is more than its debt: they include interest to come.
function stillToPay(loan: Loan): string | null {
  const left = remainingPayments(loan, today());
  if (left === 0) return null;
  const last = new Date(addMonths(loan.firstPayment, loan.months - 1));
  return `${left} ${left === 1 ? "payment" : "payments"} of ${formatMoney(loan.monthlyPayment)} left (${formatMoney(left * loan.monthlyPayment)}) until ${formatMonth(last)}`;
}
