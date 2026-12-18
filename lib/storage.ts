import { demo, pool } from "./auth";
import { type Database, type Profile } from "./rules";
import fs from "node:fs";
const dir = ".kajasep-demo";
function seed(): Database {
  const people = [
    "Nara Ayuning",
    "Raka Pratama",
    "Kirana Putri",
    "Dimas Aditya",
    "Aulia Renata",
    "Arga Wijaya",
  ].map((name, i): Profile => ({
    name,
    nick: name.split(" ")[0],
    role: "vanguard",
    id: "v" + i,
    slots: (i % 2) + 1,
    major: [
      "Informatics",
      "Management",
      "Visual Communication Design",
      "Industrial Engineering",
      "Mathematics",
      "Civil Engineering",
    ][i],
    bio: [
      "I love talking about campus life, finding good coffee, and learning about investing together.",
      "You’ll usually find me on the basketball court or trying new places to eat in Bandung.",
      "I always carry a sketchbook. Let’s swap movie recommendations and talk about KSEP!",
      "I love biking around Bandung and discovering street food.",
      "My favorite weekends are spent hiking with friends from campus.",
      "I love going to concerts and collecting vinyl records.",
    ][i],
    tags: [
      "Coffee, Investing",
      "Basketball, Food",
      "Film, Art",
      "Cycling, Food",
      "Camping, Hiking",
      "Music, Concerts",
    ][i],
    board: "/demo-" + i + ".webp",
    contact: "Demo contact for " + name,
  }));
  return {
    people,
    entries: [],
    open: true,
    accounts: { "v0@demo.invalid": "v0" },
  };
}
export async function access<T>(
  write: boolean,
  fn: (db: Database) => T,
  images = new Map<string, Buffer>(),
) {
  if (demo) {
    fs.mkdirSync(dir, { recursive: true });
    const file = dir + "/state.json";
    const db: Database = fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, "utf8"))
      : seed();
    const result = fn(db);
    if (write) {
      for (const [id, b] of images) fs.writeFileSync(dir + "/" + id, b);
      fs.writeFileSync(file + ".tmp", JSON.stringify(db));
      fs.renameSync(file + ".tmp", file);
    }
    return result;
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT data FROM kajasep WHERE id=1" + (write ? " FOR UPDATE" : ""),
    );
    const db = rows[0].data as Database;
    const result = fn(db);
    if (write) {
      for (const [id, b] of images)
        await client.query("INSERT INTO kajasep_image VALUES($1,$2)", [id, b]);
      await client.query("UPDATE kajasep SET data=$1 WHERE id=1", [db]);
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function picture(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return;
  if (demo)
    return fs.existsSync(dir + "/" + id)
      ? fs.readFileSync(dir + "/" + id)
      : undefined;
  return (
    await pool.query("SELECT content FROM kajasep_image WHERE id=$1", [id])
  ).rows[0]?.content;
}
