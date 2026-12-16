import postgres from "postgres";
import { readFile, mkdir } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
export type Sql = <T = Record<string, string>>(
  sql: string,
  params?: unknown[],
) => Promise<T[]>;
export type DB = {
  transaction: <T>(fn: (q: Sql) => Promise<T>) => Promise<T>;
  local: boolean;
};
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export const demo =
  process.env.NODE_ENV === "development" && process.env.GIT404_DEMO === "true";
export function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new Problem("Configure Supabase before publishing.", 503);
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
export async function localDB(dir?: string): Promise<DB> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) await mkdir(dir, { recursive: true });
  const pg = new PGlite(dir);
  if (
    !(await pg.query("select 1 from pg_namespace where nspname='git404'")).rows
      .length
  ) {
    const moderation = await readFile(
      "supabase/migrations/202612160003_moderate.sql",
      "utf8",
    );
    const schema = await readFile(
      "supabase/migrations/202612160001_core.sql",
      "utf8",
    );
    await pg.exec(`begin; create role anon; create role authenticated;
 create schema auth;create table auth.users(id uuid primary key);
 ${schema}
 ${moderation}
 create table git404.local_bytes(hash text primary key references git404.objects on delete cascade,content text not null);
 commit;`);
  }
  return {
    local: true,
    transaction: (fn) =>
      pg.transaction(async (tx) => {
        await tx.exec("set local search_path=pg_catalog,git404");
        return fn(
          async <T>(s: string, p?: unknown[]) => (await tx.query<T>(s, p)).rows,
        );
      }),
  };
}
async function connect(): Promise<DB> {
  if (demo) return localDB(".local/pg");
  if (!process.env.DATABASE_URL)
    throw new Problem(
      "Connect Supabase or start the local demo with npm run demo.",
      503,
    );
  const pool = postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 3,
    idle_timeout: 15,
    connect_timeout: 10,
    ssl: {
      ca: await readFile("supabase/prod-ca-2021.crt", "utf8"),
      rejectUnauthorized: true,
    },
  });
  return {
    local: false,
    async transaction<T>(fn: (q: Sql) => Promise<T>) {
      const result = await pool.begin(async (tx) => {
        await tx.unsafe("set local search_path=pg_catalog,git404");
        return fn(
          async <R>(s: string, p: unknown[] = []) =>
            Array.from(
              await tx.unsafe(s, p as postgres.ParameterOrJSON<never>[]),
            ) as R[],
        );
      });
      return result as T;
    },
  };
}
const cache = globalThis as typeof globalThis & { git404?: Promise<DB> };
export function database() {
  return (cache.git404 ??= connect().catch((err) => {
    delete cache.git404;
    throw err;
  }));
}
