import { queryOptions } from "@tanstack/react-query";

// Succeeds when the API answers /health with a 2xx; the body carries nothing more.
export const healthQuery = queryOptions({
  queryKey: ["health"],
  queryFn: async ({ signal }) => {
    const response = await fetch(`${import.meta.env.VITE_API_URL}/health`, {
      signal,
    });
    if (!response.ok) {
      throw new Error(`API responded with ${String(response.status)}`);
    }
    return null;
  },
});
