import { NotFoundException } from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { AccountService } from "./account.service.ts";

const service = new AccountService();
const [alice, bob] = useTestUsers();

describe("AccountService", () => {
  it("creates, updates and deletes an account", async () => {
    const created = await service.create(alice, {
      name: "N26",
      type: "checking",
    });
    expect(created).toEqual({
      id: expect.any(String),
      name: "N26",
      type: "checking",
      onBudget: true,
      closed: false,
      balance: 0,
    });

    const updated = await service.update(alice, created.id, { closed: true });
    expect(updated.closed).toBe(true);
    expect(await service.get(alice, created.id)).toEqual(updated);

    await service.remove(alice, created.id);
    await expect(service.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("keeps investment and loan accounts off budget unless told otherwise", async () => {
    const investment = await service.create(alice, {
      name: "Trading 212",
      type: "investment",
    });
    const loan = await service.create(alice, {
      name: "Motorcycle loan",
      type: "loan",
      onBudget: true,
    });
    expect(investment.onBudget).toBe(false);
    expect(loan.onBudget).toBe(true);
  });

  it("accepts an id chosen by the client", async () => {
    const id = crypto.randomUUID();
    const created = await service.create(alice, {
      id,
      name: "Cash",
      type: "cash",
    });
    expect(created.id).toBe(id);
  });

  it("hides one user's accounts from another", async () => {
    const own = await service.create(alice, { name: "Mine", type: "savings" });

    expect(await service.list(bob)).not.toContainEqual(own);
    await expect(service.get(bob, own.id)).rejects.toThrow(NotFoundException);
    await expect(
      service.update(bob, own.id, { name: "Stolen" }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove(bob, own.id)).rejects.toThrow(
      NotFoundException,
    );
    expect(await service.get(alice, own.id)).toEqual(own);
  });
});
