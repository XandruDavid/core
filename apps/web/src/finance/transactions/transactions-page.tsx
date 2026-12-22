import { useLiveQuery } from "@tanstack/react-db";
import { getRouteApi, Link } from "@tanstack/react-router";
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
    <main
      style={{
        boxSizing: "border-box",
        height: "calc(100dvh - 16px)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <h1>Transactions</h1>
      <p>
        <Link to="/finance">Finance</Link>
      </p>
      <Filters search={search} />
      <TransactionsTable data={data} search={search} />
    </main>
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
    <search style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
      <label>
        Search{" "}
        <input
          type="search"
          value={search.text ?? ""}
          onChange={(event) => {
            set("text", event.target.value);
          }}
        />
      </label>
      <label>
        Account{" "}
        <select
          value={search.account ?? ""}
          onChange={(event) => {
            set("account", event.target.value);
          }}
        >
          <option value="">All</option>
          {accountRows.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Category{" "}
        <select
          value={search.category ?? ""}
          onChange={(event) => {
            set("category", event.target.value);
          }}
        >
          <option value="">All</option>
          <option value={uncategorised}>Uncategorised</option>
          {groupRows.map((group) => (
            <optgroup key={group.id} label={group.name}>
              {categoryRows
                .filter(({ groupId }) => groupId === group.id)
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        From{" "}
        <input
          type="date"
          value={search.from ?? ""}
          onChange={(event) => {
            set("from", event.target.value);
          }}
        />
      </label>
      <label>
        To{" "}
        <input
          type="date"
          value={search.to ?? ""}
          onChange={(event) => {
            set("to", event.target.value);
          }}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={search.reviewed === false}
          onChange={(event) => {
            set("reviewed", event.target.checked ? false : undefined);
          }}
        />{" "}
        Needs review
      </label>
      <button
        type="button"
        disabled={Object.keys(search).length === 0}
        onClick={() => {
          change({});
        }}
      >
        Clear
      </button>
    </search>
  );
}
