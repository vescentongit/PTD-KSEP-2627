import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { sessionPolicy } from "./session";
// A local .env copied into Vercel must not send OAuth callbacks to localhost.
const configuredURL = process.env.BETTER_AUTH_URL?.trim();
export const authOrigin =
  process.env.VERCEL === "1" && !configuredURL?.startsWith("https://")
    ? "https://ptd-ksep-2627.vercel.app"
    : configuredURL && new URL(configuredURL).origin;
export const ready = !!(
  process.env.DATABASE_URL &&
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  process.env.BETTER_AUTH_SECRET &&
  authOrigin &&
  process.env.ADMIN_EMAIL
);
export const demo =
  process.env.NODE_ENV === "development" &&
  !process.env.DATABASE_URL &&
  !process.env.GOOGLE_CLIENT_ID;
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 4,
});
export const auth = ready
  ? betterAuth({
      database: pool,
      session: sessionPolicy,
      baseURL: authOrigin,
      secret: process.env.BETTER_AUTH_SECRET,
      socialProviders: {
        google: {
          prompt: "select_account",
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      },
    })
  : null;
