import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { Pool } from "pg";

export type Dialect = "sqlite" | "postgres";

function databaseUrl(): string {
  return (process.env.DATABASE_URL || "").trim();
}

export function dialect(): Dialect {
  return databaseUrl().startsWith("postgres") ? "postgres" : "sqlite";
}

let sqlite: Database.Database | null = null;
let pool: Pool | null = null;

export function isDemo(): boolean {
  return process.env.EDUVERSE_DEMO === "1" && !databaseUrl().startsWith("postgres");
}

/**
 * Demo deployments (for example Vercel Hobby) have no persistent disk. The database
 * starts as a copy of the bundled sample database and lives in the temporary
 * directory, so writes work but are lost when the instance restarts.
 */
function demoFile(): string {
  const target = process.env.DEMO_DB_PATH || "/tmp/eduverse-demo.db";
  if (!fs.existsSync(target)) {
    const bundled = path.join(process.cwd(), "demo", "eduverse-demo.db");
    try {
      fs.copyFileSync(bundled, target);
    } catch {
      // Fall back to an empty database so the app still starts and shows setup errors.
      fs.writeFileSync(target, "");
    }
  }
  return target;
}

export function sqliteFile(): string {
  if (isDemo()) return demoFile();
  const p = process.env.SQLITE_PATH || path.join(process.cwd(), "data", "eduverse.db");
  fs.mkdirSync(path.dirname(p), { recursive: true });
  return p;
}

function getSqlite(): Database.Database {
  if (!sqlite) {
    sqlite = new Database(sqliteFile());
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
  }
  return sqlite;
}

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: databaseUrl(),
      max: Number(process.env.PG_POOL_MAX || 5),
      ssl: databaseUrl().includes("sslmode=disable") ? false : { rejectUnauthorized: false }
    });
  }
  return pool;
}

function normalize(params: unknown[]): unknown[] {
  return params.map((v) => {
    if (v === undefined) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v instanceof Date) return v.toISOString();
    if (v !== null && typeof v === "object") return JSON.stringify(v);
    return v;
  });
}

/** Convert `?` placeholders to `$1..$n` for PostgreSQL, leaving quoted text alone. */
function toPg(sql: string): string {
  let i = 0;
  let out = "";
  let inSingle = false;
  for (const ch of sql) {
    if (ch === "'") inSingle = !inSingle;
    if (ch === "?" && !inSingle) {
      i += 1;
      out += `$${i}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const p = normalize(params);
  if (dialect() === "postgres") {
    const res = await getPool().query(toPg(sql), p);
    return res.rows as T[];
  }
  const db = getSqlite();
  const stmt = db.prepare(sql);
  if (/^\s*(select|with|pragma)/i.test(sql)) {
    return stmt.all(...p) as T[];
  }
  stmt.run(...p);
  return [];
}

export async function q1<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows.length ? rows[0] : null;
}

export async function count(sql: string, params: unknown[] = []): Promise<number> {
  const row = await q1<{ n: number | string }>(sql, params);
  return Number(row?.n ?? 0);
}

export async function exec(sql: string): Promise<void> {
  if (dialect() === "postgres") {
    await getPool().query(sql);
    return;
  }
  getSqlite().exec(sql);
}

export function uid(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function closeDb(): Promise<void> {
  if (sqlite) {
    sqlite.close();
    sqlite = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
