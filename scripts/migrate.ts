import fs from "node:fs";
import path from "node:path";
import { exec, dialect, sqliteFile, closeDb } from "../src/lib/db";

async function main() {
  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  await exec(schema);
  console.log(`Schema applied (${dialect()}${dialect() === "sqlite" ? `: ${sqliteFile()}` : ""})`);
  await closeDb();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
