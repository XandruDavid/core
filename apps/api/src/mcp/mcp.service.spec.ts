import { Test } from "@nestjs/testing";
import { z } from "zod";
import { useTestUsers } from "../../test/test-users.ts";
import { UploadService } from "../uploads/upload.service.ts";
import { McpModule } from "./mcp.module.ts";
import { McpService } from "./mcp.service.ts";

const [alice] = useTestUsers();

const reply = z.object({
  result: z.object({
    isError: z.boolean().optional(),
    content: z.array(z.object({ text: z.string() })).optional(),
    structuredContent: z.unknown().optional(),
    tools: z.array(z.object({ name: z.string() })).optional(),
  }),
});

async function connect() {
  const module = await Test.createTestingModule({
    imports: [McpModule],
  }).compile();
  const mcp = module.get(McpService);

  const request = (
    method: string,
    params: object,
    scopes = ["finance:read", "finance:write"],
  ) =>
    mcp.handler.fetch(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
      {
        authInfo: {
          token: "",
          clientId: "test",
          scopes,
          extra: { userId: alice },
        },
      },
    );
  const send = async (method: string, params: object) => {
    const response = await request(method, params);
    const body = await response.text();
    return reply.parse(JSON.parse(body.replace(/^[^{]*data: /s, ""))).result;
  };
  return {
    uploads: module.get(UploadService, { strict: false }),
    request,
    tools: async () =>
      ((await send("tools/list", {})).tools ?? []).map(({ name }) => name),
    // Calls a tool and reads its result as `shape`.
    call: async <T>(name: string, input: object, shape: z.ZodType<T>) => {
      const result = await send("tools/call", { name, arguments: input });
      if (result.isError) throw new Error(result.content?.[0]?.text);
      return shape.parse(result.structuredContent);
    },
  };
}

const withId = z.object({ id: z.string() });
const review = z.object({
  unreviewed: z.number(),
  groups: z.array(
    z.object({
      name: z.string(),
      count: z.number(),
      handledBefore: z.array(
        z.object({
          payee: z.string(),
          category: z.string(),
          amountMin: z.number(),
        }),
      ),
    }),
  ),
});

describe("McpService", () => {
  it("offers a tool per thing an agent does", async () => {
    const { tools } = await connect();
    expect((await tools()).sort()).toEqual([
      "add_categories",
      "add_transactions",
      "create_account",
      "create_import_upload",
      "delete_account",
      "delete_category",
      "delete_category_group",
      "delete_transactions",
      "find_transactions",
      "get_transactions_to_review",
      "hello",
      "import_transactions",
      "list_accounts",
      "list_categories",
      "note_balance",
      "split_transaction",
      "update_account",
      "update_category",
      "update_category_group",
      "update_transactions",
    ]);
  });

  it("asks for a domain's read and write access together, keeping what was granted", async () => {
    const { request } = await connect();
    const challenge = async (name: string, scopes: string[]) => {
      const response = await request(
        "tools/call",
        { name, arguments: {} },
        scopes,
      );
      expect(response.status).toBe(403);
      return response.headers.get("WWW-Authenticate");
    };
    expect(await challenge("list_accounts", ["finance:write"])).toContain(
      'scope="finance:read finance:write"',
    );
    expect(await challenge("create_account", ["offline_access"])).toContain(
      'scope="finance:write finance:read offline_access"',
    );
  });

  it("takes a new user from a bank export to reviewed transactions", async () => {
    const { call, uploads } = await connect();
    const header = `Booking Date,Value Date,Partner Name,Partner Iban,Type,Payment Reference,Account Name,Amount (EUR),Original Amount,Original Currency,Exchange Rate`;
    const row = (date: string, amount: string) =>
      `${date},${date},APPLE.COM/BILL,,Presentment,,Main Account,${amount},,,`;
    const file = (...rows: string[]) => [header, ...rows].join("\n");

    const { id: accountId } = await call(
      "create_account",
      { name: "N26", type: "checking" },
      withId,
    );
    await call(
      "add_categories",
      { groups: [{ name: "Digital", categories: ["Subscriptions"] }] },
      z.object({}),
    );
    const months = [row("2026-10-01", "-10.99"), row("2026-11-01", "-10.99")];
    const importFile = async (rows: string[]) => {
      const { uploadId } = await call(
        "create_import_upload",
        {},
        z.object({ uploadId: z.string() }),
      );
      uploads.receive(uploadId, file(...rows));
      return call(
        "import_transactions",
        { accountId, uploadId },
        z.object({ added: z.number() }),
      );
    };
    expect(await importFile(months)).toEqual({ added: 2 });

    const first = await call("get_transactions_to_review", {}, review);
    expect(first).toMatchObject({
      unreviewed: 2,
      groups: [{ name: "APPLE.COM/BILL", count: 2, handledBefore: [] }],
    });
    const update = (input: object) =>
      call(
        "update_transactions",
        input,
        z.object({
          updated: z.number(),
          changes: z.array(z.object({ count: z.number(), total: z.number() })),
        }),
      );
    const change = {
      names: ["APPLE.COM/BILL"],
      payee: "Apple",
      category: "Subscriptions",
      reviewed: true,
    };
    const matched = { updated: 2, changes: [{ count: 2, total: -2198 }] };
    expect(await update({ changes: [change], dryRun: true })).toEqual(matched);
    // Neither the dry run nor a change that matches more than expected saves anything.
    await expect(
      update({ changes: [{ ...change, expectedCount: 1 }] }),
    ).rejects.toThrow("matches 2 transactions");
    expect(await call("get_transactions_to_review", {}, review)).toEqual(first);
    expect(
      await update({ changes: [{ ...change, expectedCount: 2 }] }),
    ).toEqual(matched);

    // Next month's export overlaps, and brings a phone from the same shop.
    expect(
      await importFile([...months, row("2026-12-01", "-1199.00")]),
    ).toEqual({ added: 1 });
    expect(await call("get_transactions_to_review", {}, review)).toMatchObject({
      unreviewed: 1,
      groups: [
        {
          handledBefore: [
            { payee: "Apple", category: "Subscriptions", amountMin: -1099 },
          ],
        },
      ],
    });
    expect(
      await call(
        "list_accounts",
        {},
        z.object({ accounts: z.array(z.object({ balance: z.number() })) }),
      ),
    ).toEqual({ accounts: [{ balance: -122098 }] });
  });
});
