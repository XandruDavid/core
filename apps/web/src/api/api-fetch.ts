// Calls the API with the session cookie. The JSON body comes back as T, which callers take from the
// API's contract types (`api/<domain>/...contract`): both apps share them, so the body is trusted
// rather than parsed. A failed request throws the API's error message.
export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    ...init,
    credentials: "include",
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new Error(
      body &&
        typeof body === "object" &&
        "message" in body &&
        typeof body.message === "string"
        ? body.message
        : `API responded with ${String(response.status)}`,
    );
  }
  return response.json();
}
