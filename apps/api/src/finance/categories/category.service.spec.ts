import { ConflictException, NotFoundException } from "@nestjs/common";
import { useTestUsers } from "../../../test/test-users.ts";
import { CategoryService } from "./category.service.ts";
import { CategoryGroupService } from "./category-group.service.ts";

const groups = new CategoryGroupService();
const categories = new CategoryService(groups);
const [alice, bob] = useTestUsers();

describe("CategoryService", () => {
  it("creates, moves and deletes a category", async () => {
    const food = await groups.create(alice, { name: "Food" });
    const fun = await groups.create(alice, { name: "Fun" });

    const created = await categories.create(alice, {
      groupId: food.id,
      name: "Restaurants",
    });
    expect(created).toEqual({
      id: expect.any(String),
      groupId: food.id,
      name: "Restaurants",
    });

    const moved = await categories.update(alice, created.id, {
      groupId: fun.id,
    });
    expect(moved.groupId).toBe(fun.id);

    await categories.remove(alice, created.id);
    await expect(categories.get(alice, created.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuses a duplicate name", async () => {
    const group = await groups.create(alice, { name: "Housing" });
    await categories.create(alice, { groupId: group.id, name: "Rent" });
    await expect(
      categories.create(alice, { groupId: group.id, name: "Rent" }),
    ).rejects.toThrow(ConflictException);
  });

  it("adds categories to new and existing groups, all or none", async () => {
    const before = await categories.tree(alice);
    await categories.addTree(alice, {
      groups: [
        { name: "Pets", categories: ["Food for pets", "Vet"] },
        { name: "Own accounts", kind: "transfer", categories: ["Savings"] },
      ],
    });
    const { groups: added } = await categories.addTree(alice, {
      groups: [{ name: "Pets", categories: ["Toys"] }],
    });
    expect(added).toHaveLength(before.groups.length + 2);
    expect(added).toContainEqual({
      id: expect.any(String),
      name: "Pets",
      kind: "spending",
      categories: ["Food for pets", "Toys", "Vet"].map((name) => ({
        id: expect.any(String),
        name,
      })),
    });
    expect(added.find(({ name }) => name === "Own accounts")?.kind).toBe(
      "transfer",
    );

    // Neither a taken category name nor another kind for a group leaves anything behind.
    for (const group of [
      { name: "Pets", categories: ["Vet"] },
      { name: "Pets", kind: "income" as const, categories: ["Shows"] },
    ]) {
      await expect(
        categories.addTree(alice, {
          groups: [{ name: "Garden", categories: ["Plants"] }, group],
        }),
      ).rejects.toThrow(ConflictException);
    }
    expect(await categories.tree(alice)).toEqual({ groups: added });
    expect(await categories.tree(bob)).toEqual({ groups: [] });
  });

  it("hides one user's categories and groups from another", async () => {
    const group = await groups.create(alice, { name: "Hobbies" });
    const own = await categories.create(alice, {
      groupId: group.id,
      name: "Music",
    });
    const bobsGroup = await groups.create(bob, { name: "Bob's" });

    expect(await categories.list(bob)).toEqual([]);
    await expect(categories.get(bob, own.id)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      categories.update(bob, own.id, { name: "Stolen" }),
    ).rejects.toThrow(NotFoundException);
    await expect(categories.remove(bob, own.id)).rejects.toThrow(
      NotFoundException,
    );
    // Nobody can put a category in someone else's group.
    await expect(
      categories.create(bob, { groupId: group.id, name: "Sneaky" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      categories.update(alice, own.id, { groupId: bobsGroup.id }),
    ).rejects.toThrow(NotFoundException);
  });
});
