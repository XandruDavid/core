import { Page, PageSection } from "@/components/page.tsx";
import { SavingsChart } from "./savings-chart.tsx";

export function SavingsPage() {
  return (
    <Page title="Savings">
      <PageSection title="Savings per month">
        <SavingsChart />
      </PageSection>
    </Page>
  );
}
