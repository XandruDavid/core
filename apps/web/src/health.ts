const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export interface HealthResponse {
  status: "ok";
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    value.status === "ok"
  );
}

export async function fetchHealth(
  signal: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch(`${apiUrl}/health`, { signal });
  if (!response.ok) {
    throw new Error(`API responded with ${String(response.status)}`);
  }
  const body: unknown = await response.json();
  if (!isHealthResponse(body)) {
    throw new Error("API returned an unexpected health response");
  }
  return body;
}
