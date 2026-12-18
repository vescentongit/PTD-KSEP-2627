import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL belum diisi");
const database = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const { runMigrations } = await getMigrations({ database });
  await runMigrations();
  await database.query(`CREATE TABLE IF NOT EXISTS kajasep (id int PRIMARY KEY, data jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS kajasep_image (id text PRIMARY KEY, content bytea NOT NULL);
 INSERT INTO kajasep VALUES (1,'{"people":[],"entries":[],"open":false,"accounts":{}}') ON CONFLICT DO NOTHING`);
} finally {
  await database.end();
}
