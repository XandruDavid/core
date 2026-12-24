import { useLiveQuery } from "@tanstack/react-db";
import { getRouteApi } from "@tanstack/react-router";
import { ButtonLink } from "@/components/button-link.tsx";
import { Page, PageSection } from "@/components/page.tsx";
import { Toolbar } from "@/components/toolbar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Field, FieldLabel } from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select.tsx";
import { accounts } from "../accounts/accounts.collection.ts";
import { categories } from "../categories/categories.collection.ts";
import { categoryGroups } from "../categories/category-groups.collection.ts";
import { useTransactionRows } from "./transaction-rows.ts";
import {
  type TransactionsSearch,
  uncategorised,
  validateTransactionsSearch,
} from "./transactions-search.ts";
import { TransactionsTable } from "./transactions-table.tsx";

const route = getRouteApi("/_authenticated/finance/transactions");

export function TransactionsPage() {
  const search = route.useSearch();
  const data = useTransactionRows();

  return (
    <Page
      title="Transactions"
      fill
      actions={
        <ButtonLink variant="outline" to="/finance">
          Finance
        </ButtonLink>
      }
    >
      <PageSection fill>
        <Filters search={search} />
        <TransactionsTable data={data} search={search} />
      </PageSection>
    </Page>
  );
}

function Filters({ search }: { search: TransactionsSearch }) {
  const navigate = route.useNavigate();
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }).orderBy(({ account }) => account.name),
  );
  const { data: groupRows } = useLiveQuery((q) =>
    q.from({ group: categoryGroups }).orderBy(({ group }) => group.name),
  );
  const { data: categoryRows } = useLiveQuery((q) =>
    q.from({ category: categories }).orderBy(({ category }) => category.name),
  );

  // Replacing keeps typing out of the history.
  const change = (next: TransactionsSearch) =>
    void navigate({ search: next, replace: true });
  // Validating drops an emptied filter from the URL.
  const set = (key: keyof TransactionsSearch, value: unknown) => {
    change(validateTransactionsSearch({ ...search, [key]: value }));
  };

  return (
    <search>
      <Toolbar>
        <Field>
          <FieldLabel htmlFor="text">Search</FieldLabel>
          <Input
            id="text"
            type="search"
            value={search.text ?? ""}
            onChange={(event) => {
              set("text", event.target.value);
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="account">Account</FieldLabel>
          <NativeSelect
            id="account"
            value={search.account ?? ""}
            onChange={(event) => {
              set("account", event.target.value);
            }}
          >
            <NativeSelectOption value="">All</NativeSelectOption>
            {accountRows.map(({ id, name }) => (
              <NativeSelectOption key={id} value={id}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="category">Category</FieldLabel>
          <NativeSelect
            id="category"
            value={search.category ?? ""}
            onChange={(event) => {
              set("category", event.target.value);
            }}
          >
            <NativeSelectOption value="">All</NativeSelectOption>
            <NativeSelectOption value={uncategorised}>
              Uncategorised
            </NativeSelectOption>
            {groupRows.map((group) => (
              <NativeSelectOptGroup key={group.id} label={group.name}>
                {categoryRows
                  .filter(({ groupId }) => groupId === group.id)
                  .map(({ id, name }) => (
                    <NativeSelectOption key={id} value={id}>
                      {name}
                    </NativeSelectOption>
                  ))}
              </NativeSelectOptGroup>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="from">From</FieldLabel>
          <Input
            id="from"
            type="date"
            value={search.from ?? ""}
            onChange={(event) => {
              set("from", event.target.value);
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="to">To</FieldLabel>
          <Input
            id="to"
            type="date"
            value={search.to ?? ""}
            onChange={(event) => {
              set("to", event.target.value);
            }}
          />
        </Field>
        <Field orientation="horizontal">
          <Checkbox
            id="unreviewed"
            checked={search.reviewed === false}
            onCheckedChange={(checked) => {
              set("reviewed", checked ? false : undefined);
            }}
          />
          <FieldLabel htmlFor="unreviewed">Needs review</FieldLabel>
        </Field>
        <Button
          variant="outline"
          disabled={Object.keys(search).length === 0}
          onClick={() => {
            change({});
          }}
        >
          Clear
        </Button>
      </Toolbar>
    </search>
  );
}
