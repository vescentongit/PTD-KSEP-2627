import { betterAuth } from "better-auth";
import { Pool } from "pg";
export const ready = !!(
  process.env.DATABASE_URL &&
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  process.env.BETTER_AUTH_SECRET &&
  process.env.BETTER_AUTH_URL &&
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
      baseURL: process.env.BETTER_AUTH_URL,
      secret: process.env.BETTER_AUTH_SECRET,
      socialProviders: {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      },
    })
  : null;
