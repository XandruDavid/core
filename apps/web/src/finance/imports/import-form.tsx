import { useDbClient, useLiveQuery } from "@tanstack/react-db";
import { useMutation } from "@tanstack/react-query";
import type {
  ImportResult,
  ImportTransactionsInput,
} from "api/finance/imports/import.contract";
import { type DragEvent, useState } from "react";
import { Toolbar } from "@/components/toolbar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Field, FieldError, FieldLabel } from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select.tsx";
import { apiFetch } from "../../api/api-fetch.ts";
import { accounts } from "../accounts/accounts.collection.ts";
import { transactions } from "../transactions/transactions.collection.ts";

const importFile = (input: ImportTransactionsInput) =>
  apiFetch<ImportResult>("/finance/imports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

const plural = (count: number, word: string) =>
  `${String(count)} ${word}${count === 1 ? "" : "s"}`;

// Imports a bank export (an N26 CSV) into an account: dropping or picking a file previews what
// the import would do, and confirming imports it.
export function ImportForm() {
  const dbClient = useDbClient();
  const { data: accountRows } = useLiveQuery((q) =>
    q.from({ account: accounts }),
  );
  const open = accountRows.filter((account) => !account.closed);
  const [accountId, setAccountId] = useState("");
  const [file, setFile] = useState<{ name: string; text: string }>();
  const target = accountId || open[0]?.id || "";

  const preview = useMutation({ mutationFn: importFile });
  const run = useMutation({
    mutationFn: importFile,
    onSuccess: () => dbClient.collection(transactions).utils.refetch(),
  });

  async function choose(chosen: File | undefined) {
    if (!chosen || !target) return;
    const text = await chosen.text();
    setFile({ name: chosen.name, text });
    run.reset();
    preview.mutate({ accountId: target, file: text, dryRun: true });
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    void choose(event.dataTransfer.files[0]);
  }

  function cancel() {
    setFile(undefined);
    preview.reset();
    run.reset();
  }

  return (
    <section
      className="flex flex-col gap-4"
      onDragOver={(event) => {
        event.preventDefault();
      }}
      onDrop={drop}
    >
      <Toolbar>
        <Field>
          <FieldLabel htmlFor="import-account">Account</FieldLabel>
          <NativeSelect
            id="import-account"
            value={target}
            onChange={(event) => {
              setAccountId(event.target.value);
              cancel();
            }}
          >
            {open.map((account) => (
              <NativeSelectOption key={account.id} value={account.id}>
                {account.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="import-file">
            Drop an N26 CSV export here, or pick one
          </FieldLabel>
          <Input
            id="import-file"
            type="file"
            accept=".csv,text/csv"
            disabled={!target}
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </Field>
      </Toolbar>

      {preview.isPending && <p>Reading {file?.name}…</p>}
      <FieldError>{preview.error?.message}</FieldError>
      {file && preview.data && !run.data && (
        <>
          <p>
            {file.name}: {plural(preview.data.added, "new transaction")},{" "}
            {plural(preview.data.skipped, "row")} imported before.
          </p>
          <Toolbar>
            <Button
              disabled={preview.data.added === 0 || run.isPending}
              onClick={() => {
                run.mutate({ accountId: target, file: file.text });
              }}
            >
              {run.isPending ? "Importing…" : "Import"}
            </Button>
            <Button variant="outline" onClick={cancel}>
              Cancel
            </Button>
          </Toolbar>
        </>
      )}
      <FieldError>{run.error?.message}</FieldError>
      {run.data && (
        <p>
          Imported {plural(run.data.added, "transaction")}
          {run.data.skipped > 0 &&
            `, skipped ${plural(run.data.skipped, "row")} imported before`}
          .
        </p>
      )}
    </section>
  );
}
