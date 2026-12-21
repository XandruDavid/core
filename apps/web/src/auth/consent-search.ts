export interface ConsentSearch {
  client_id: string;
  scope: string;
}

// The parts of the authorization request the consent page displays. The rest of the URL stays as
// is: the auth client reads the whole signed request from it.
export function validateConsentSearch(
  search: Record<string, unknown>,
): ConsentSearch {
  const { client_id, scope } = search;
  return {
    client_id: typeof client_id === "string" ? client_id : "",
    scope: typeof scope === "string" ? scope : "",
  };
}
