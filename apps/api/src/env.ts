import { z } from "zod";

// The API's configuration, checked once at startup. BETTER_AUTH_SECRET is read by Better Auth
// itself.
const schema = z.object({
  PORT: z.coerce.number().int().positive(),
  WEB_ORIGIN: z.url(),
  DATABASE_URL: z.url(),
  BETTER_AUTH_URL: z.url(),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  throw new Error(
    `Invalid environment (see .env.example):\n${z.prettifyError(result.error)}`,
  );
}

export const env = result.data;
