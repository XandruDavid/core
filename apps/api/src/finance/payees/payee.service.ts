import { Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../database/database.ts";
import { constraintErrors, found } from "../../database/errors.ts";
import { payees, transactions } from "../finance.schema.ts";
import type {
  CreatePayeeInput,
  Payee,
  UpdatePayeeInput,
} from "./payee.contract.ts";

// The columns a payee is returned with; internal ones like user_id stay out.
const columns = { id: payees.id, name: payees.name };

const notFound = "Payee not found";
const conflict = constraintErrors({
  payee_user_id_name_key: "A payee with this name exists",
});

// Every method takes the acting user's id first and only sees that user's payees.
@Injectable()
export class PayeeService {
  list(userId: string): Promise<Payee[]> {
    return db
      .select(columns)
      .from(payees)
      .where(eq(payees.userId, userId))
      .orderBy(asc(payees.name));
  }

  async get(userId: string, id: string): Promise<Payee> {
    const [row] = await db
      .select(columns)
      .from(payees)
      .where(and(eq(payees.id, id), eq(payees.userId, userId)));
    return found(row, notFound);
  }

  async create(userId: string, input: CreatePayeeInput): Promise<Payee> {
    const [row] = await db
      .insert(payees)
      .values({ ...input, userId })
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  async update(
    userId: string,
    id: string,
    input: UpdatePayeeInput,
  ): Promise<Payee> {
    if (Object.keys(input).length === 0) return this.get(userId, id);
    const [row] = await db
      .update(payees)
      .set(input)
      .where(and(eq(payees.id, id), eq(payees.userId, userId)))
      .returning(columns)
      .catch(conflict);
    return found(row, notFound);
  }

  // Its transactions are left without a payee.
  async remove(userId: string, id: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx
        .update(transactions)
        .set({ payeeId: null })
        .where(
          and(eq(transactions.userId, userId), eq(transactions.payeeId, id)),
        );
      const [row] = await tx
        .delete(payees)
        .where(and(eq(payees.id, id), eq(payees.userId, userId)))
        .returning({ id: payees.id });
      found(row, notFound);
    });
  }
}
