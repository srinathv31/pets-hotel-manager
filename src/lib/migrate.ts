import { readFileSync } from "node:fs";
import { join } from "node:path";
import type Database from "better-sqlite3";

export function migrate(db: Database.Database): void {
  const sql = readFileSync(join(process.cwd(), "src/lib/schema.sql"), "utf8");
  db.exec(sql);
}
