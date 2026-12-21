import { ConflictException, NotFoundException } from "@nestjs/common";
import { SQL } from "bun";
import { DrizzleQueryError } from "drizzle-orm";

// A query's single row, or a 404. Services scope queries by user, so another user's row is
// reported the same way as a missing one.
export function found<T>(row: T | undefined, message: string): T {
  if (!row) throw new NotFoundException(message);
  return row;
}

// A catch handler turning constraint violations into HTTP errors, with `messages` mapping each
// constraint's name to its message:
// - a unique violation becomes a 409; a taken primary key (an id the client chose) always does;
// - a foreign key violation on insert or update, i.e. a reference to a row that is missing or
//   another user's, becomes a 404.
export function constraintErrors(messages: Record<string, string>) {
  return (error: unknown): never => {
    const cause = error instanceof DrizzleQueryError ? error.cause : undefined;
    if (cause instanceof SQL.PostgresError) {
      const constraint = cause.constraint ?? "";
      const message = messages[constraint];
      if (cause.errno === "23505") {
        if (message) throw new ConflictException(message);
        if (constraint.endsWith("_pkey")) {
          throw new ConflictException("This id is already taken");
        }
      }
      if (cause.errno === "23503" && message) {
        throw new NotFoundException(message);
      }
    }
    throw error;
  };
}
