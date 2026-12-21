import { inArray } from "drizzle-orm";
import { user } from "../src/auth/auth.schema.ts";
import { db } from "../src/database/database.ts";

// Creates two users for a test file, so it can check that one can't reach the other's data, and
// deletes them with all their data afterwards.
export function useTestUsers(): [string, string] {
  const ids: [string, string] = [
    `test-${crypto.randomUUID()}`,
    `test-${crypto.randomUUID()}`,
  ];

  beforeAll(async () => {
    await db
      .insert(user)
      .values(ids.map((id) => ({ id, name: id, email: `${id}@example.com` })));
  });

  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, ids));
  });

  return ids;
}
