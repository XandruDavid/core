import { ConflictException, NotFoundException } from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { PayeeService } from "./payee.service.ts";

const payees = new PayeeService();
const [alice, bob] = useTestUsers();

describe("PayeeService", () => {
  it("creates, renames and deletes a payee", async () => {
    const created = await payees.create(alice, { name: "AMZN Mktp DE" });
    const renamed = await payees.update(alice, created.id, { name: "Amazon" });
    expect(renamed).toEqual({ id: created.id, name: "Amazon" });

    await payees.remove(alice, created.id);
    await expect(payees.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuses a duplicate name and a taken id", async () => {
    const created = await payees.create(alice, { name: "Rewe" });
    await expect(payees.create(alice, { name: "Rewe" })).rejects.toThrow(
      ConflictException,
    );
    await expect(
      payees.create(bob, { id: created.id, name: "Rewe" }),
    ).rejects.toThrow(ConflictException);
  });

  it("hides one user's payees from another", async () => {
    const own = await payees.create(alice, { name: "Landlord" });

    expect(await payees.list(bob)).not.toContainEqual(own);
    await expect(payees.get(bob, own.id)).rejects.toThrow(NotFoundException);
    await expect(
      payees.update(bob, own.id, { name: "Stolen" }),
    ).rejects.toThrow(NotFoundException);
    await expect(payees.remove(bob, own.id)).rejects.toThrow(NotFoundException);
  });
});
