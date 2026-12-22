import { useLiveQuery } from "@tanstack/react-db";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ImportResult,
  ImportTransactionsInput,
} from "api/finance/imports/import.contract";
import { type DragEvent, useState } from "react";
import { apiFetch } from "../api/api-fetch.ts";
import { accounts } from "./accounts.collection.ts";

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
  const queryClient = useQueryClient();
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
    // Imports add transactions and payees; refetching the finance collections shows them.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["finance"] }),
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
  }

  return (
    <section
      onDragOver={(event) => {
        event.preventDefault();
      }}
      onDrop={drop}
    >
      <p>
        <label>
          Account{" "}
          <select
            value={target}
            onChange={(event) => {
              setAccountId(event.target.value);
              cancel();
            }}
          >
            {open.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>{" "}
        <label>
          Drop an N26 CSV export here, or pick one{" "}
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={!target}
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
      </p>

      {preview.isPending && <p>Reading {file?.name}…</p>}
      {preview.error && <p role="alert">{preview.error.message}</p>}
      {file && preview.data && !run.data && (
        <>
          <p>
            {file.name}: {plural(preview.data.added, "new transaction")},{" "}
            {plural(preview.data.skipped, "row")} imported before.
          </p>
          <Conflicts result={preview.data} />
          <button
            type="button"
            disabled={preview.data.added === 0 || run.isPending}
            onClick={() => {
              run.mutate({ accountId: target, file: file.text });
            }}
          >
            {run.isPending ? "Importing…" : "Import"}
          </button>{" "}
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </>
      )}
      {run.error && <p role="alert">{run.error.message}</p>}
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

function Conflicts({ result }: { result: ImportResult }) {
  if (result.conflicts.length === 0) return null;
  return (
    <details>
      <summary>
        Rules disagree on {plural(result.conflicts.length, "field")}; those stay
        as if no rule set them.
      </summary>
      <ul>
        {result.conflicts.map((conflict) => (
          <li key={`${String(conflict.line)}-${conflict.field}`}>
            Line {conflict.line}: {conflict.field} (
            {plural(conflict.ruleIds.length, "rule")})
          </li>
        ))}
      </ul>
    </details>
  );
}
