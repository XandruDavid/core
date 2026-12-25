import { Page, PageSection } from "@/components/page.tsx";
import { ImportForm } from "./import-form.tsx";

export function ImportPage() {
  return (
    <Page title="Import">
      <PageSection>
        <ImportForm />
      </PageSection>
    </Page>
  );
}
