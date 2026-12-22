import { ConflictException, NotFoundException } from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { CategoryService } from "./category.service.ts";
import { CategoryGroupService } from "./category-group.service.ts";

const groups = new CategoryGroupService();
const categories = new CategoryService(groups);
const [alice, bob] = useTestUsers();

describe("CategoryGroupService", () => {
  it("creates, updates and deletes a group", async () => {
    const created = await groups.create(alice, { name: "Housing" });
    expect(created).toEqual({
      id: expect.any(String),
      name: "Housing",
      kind: "spending",
    });

    const updated = await groups.update(alice, created.id, {
      kind: "transfer",
    });
    expect(updated.kind).toBe("transfer");

    await groups.remove(alice, created.id);
    await expect(groups.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuses a duplicate name", async () => {
    await groups.create(alice, { name: "Food" });
    await expect(groups.create(alice, { name: "Food" })).rejects.toThrow(
      ConflictException,
    );
  });

  it("only deletes an empty group", async () => {
    const group = await groups.create(alice, { name: "Travel" });
    const category = await categories.create(alice, {
      groupId: group.id,
      name: "Accommodation",
    });
    await expect(groups.remove(alice, group.id)).rejects.toThrow(
      ConflictException,
    );

    await categories.remove(alice, category.id);
    await groups.remove(alice, group.id);
  });

  it("hides one user's groups from another", async () => {
    const own = await groups.create(alice, { name: "Mine" });

    expect(await groups.list(bob)).toEqual([]);
    await expect(groups.get(bob, own.id)).rejects.toThrow(NotFoundException);
    await expect(
      groups.update(bob, own.id, { name: "Stolen" }),
    ).rejects.toThrow(NotFoundException);
    await expect(groups.remove(bob, own.id)).rejects.toThrow(NotFoundException);
    // Names only have to be unique per user.
    await groups.create(bob, { name: "Mine" });
  });
});
