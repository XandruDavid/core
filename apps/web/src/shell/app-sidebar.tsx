import { eq, useLiveQuery } from "@tanstack/react-db";
import {
  HouseIcon,
  LandmarkIcon,
  LogOutIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  UploadIcon,
} from "lucide-react";
import {
  Navigation,
  NavigationButton,
  NavigationLink,
} from "@/components/navigation.tsx";
import { useSignOut } from "../auth/use-sign-out.ts";
import { transactions } from "../finance/transactions/transactions.collection.ts";
import { switchTheme, ThemeIcon } from "../theme/theme-switcher.tsx";

export function AppSidebar() {
  const signOut = useSignOut();
  const { data: unreviewed } = useLiveQuery((q) =>
    q
      .from({ transaction: transactions })
      .where(({ transaction }) => eq(transaction.reviewed, false)),
  );

  return (
    <Navigation
      title="core"
      footer={
        <>
          <NavigationLink
            to="/finance/import"
            icon={<UploadIcon />}
            label="Import"
          />
          <NavigationButton
            icon={<ThemeIcon />}
            label="Switch theme"
            onClick={switchTheme}
          />
          <NavigationButton
            icon={<LogOutIcon />}
            label="Sign out"
            onClick={() => void signOut()}
          />
        </>
      }
    >
      <NavigationLink to="/" icon={<HouseIcon />} label="Home" />
      <NavigationLink
        to="/finance/transactions"
        icon={<ReceiptTextIcon />}
        label="Transactions"
        count={unreviewed.length}
        countLabel="to review"
      />
      <NavigationLink
        to="/finance/savings"
        icon={<PiggyBankIcon />}
        label="Savings"
      />
      <NavigationLink
        to="/finance/net-worth"
        icon={<LandmarkIcon />}
        label="Net worth"
      />
    </Navigation>
  );
}
