import { ConflictException, NotFoundException } from "@nestjs/common";
import { SQL } from "bun";
import { DrizzleQueryError } from "drizzle-orm";

// A query's single row, or a 404. Services scope queries by user, so another user's row is
// reported the same way as a missing one.
export function found<T>(row: T | undefined, message: string): T {
  if (!row) throw new NotFoundException(message);
  return row;
}

// A catch handler turning unique-constraint violations into 409s: `messages` maps constraint
// names to the message for each. A taken primary key (an id the client chose) is always a 409.
export function conflicts(messages: Record<string, string>) {
  return (error: unknown): never => {
    const cause = error instanceof DrizzleQueryError ? error.cause : undefined;
    if (cause instanceof SQL.PostgresError && cause.errno === "23505") {
      const constraint = cause.constraint ?? "";
      const message =
        messages[constraint] ??
        (constraint.endsWith("_pkey") ? "This id is already taken" : undefined);
      if (message) throw new ConflictException(message);
    }
    throw error;
  };
}
