import Database from "better-sqlite3";
import { mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { migrate } from "./migrate";

let _db: Database.Database | null = null;

function dbPath(): string {
  return process.env.PET_HOTEL_DB ?? "./data/pet-hotel.db";
}

export function getDb(): Database.Database {
  if (_db) return _db;
  const path = dbPath();
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  _db = new Database(path);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  migrate(_db);
  return _db;
}

export function resetDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
