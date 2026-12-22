import { customType } from "drizzle-orm/pg-core";

// A json column. Drizzle's own turns the value into JSON text, which Bun's SQL client then encodes
// again, storing a JSON string; this one leaves the encoding to Bun.
export const json = <T>(name: string) =>
  customType<{ data: T }>({ dataType: () => "json" })(name);
