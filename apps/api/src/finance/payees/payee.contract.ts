import { z } from "zod";

// The payee API's shapes, shared by the REST controller and the MCP tools.

export const payee = z.object({
  id: z.uuid(),
  name: z.string(),
});
export type Payee = z.infer<typeof payee>;

export const createPayeeInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(100),
});
export type CreatePayeeInput = z.infer<typeof createPayeeInput>;

export const updatePayeeInput = createPayeeInput.omit({ id: true }).partial();
export type UpdatePayeeInput = z.infer<typeof updatePayeeInput>;
