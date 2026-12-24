import type { Loan } from "api/finance/accounts/account.contract";
import {
  addMonths,
  remainingPayments,
} from "api/finance/accounts/account-changes.shared";
import { formatMoney, formatMonth } from "../format.ts";
import { today, useAccountHistories } from "./account-histories.ts";

// The accounts with their balances today, and the totals over them.
export function AccountBalances() {
  const rows = useAccountHistories();
  const total = (of: typeof rows) =>
    formatMoney(of.reduce((sum, { balance }) => sum + balance, 0));

  return (
    <section>
      <h2>Accounts</h2>
      <ul>
        {rows.map(({ account, balance }) => (
          <li key={account.id}>
            {account.name}: {formatMoney(balance)}
            {account.onBudget ? "" : " (off budget)"}
            {account.closed ? " (closed)" : ""}
            {account.loan && <StillToPay loan={account.loan} />}
          </li>
        ))}
      </ul>
      <h2>Totals</h2>
      <p>On budget: {total(rows.filter(({ account }) => account.onBudget))}</p>
      <p>Net worth: {total(rows)}</p>
    </section>
  );
}

// The payments a loan still takes, which is more than its debt: they include interest to come.
function StillToPay({ loan }: { loan: Loan }) {
  const left = remainingPayments(loan, today());
  if (left === 0) return null;
  const last = new Date(addMonths(loan.firstPayment, loan.months - 1));
  return (
    <>
      , {left} {left === 1 ? "payment" : "payments"} of{" "}
      {formatMoney(loan.monthlyPayment)} left (
      {formatMoney(left * loan.monthlyPayment)}) until {formatMonth(last)}
    </>
  );
}
