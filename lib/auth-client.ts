import { createAuthClient } from "better-auth/react";

// Login runs after the portal redirects to its configured auth origin.
// Avoid resolving deployment environment URLs during static rendering.
function browserClient() {
  return createAuthClient({ baseURL: window.location.origin });
}
let client: ReturnType<typeof browserClient> | undefined;
export function getAuthClient() {
  return (client ??= browserClient());
}
