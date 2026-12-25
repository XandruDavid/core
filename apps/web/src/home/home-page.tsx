import { Page, PageSection } from "@/components/page.tsx";
import { AccountBalances } from "../finance/accounts/account-balances.tsx";

export function HomePage() {
  return (
    <Page title="Home">
      <PageSection title="Accounts">
        <AccountBalances />
      </PageSection>
    </Page>
  );
}
