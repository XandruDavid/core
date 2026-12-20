export interface AuthSearch {
  // Where to go after signing in, e.g. the page that sent you to sign in.
  redirect?: string;
}

// Accepts only paths within this app, so a crafted link can't send you to another site.
export function validateAuthSearch(
  search: Record<string, unknown>,
): AuthSearch {
  const { redirect } = search;
  if (
    typeof redirect === "string" &&
    redirect.startsWith("/") &&
    !redirect.startsWith("//")
  ) {
    return { redirect };
  }
  return {};
}
