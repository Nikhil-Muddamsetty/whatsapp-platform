import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

function connect() {
  // prepare: false keeps it compatible with connection poolers (Supabase, PgBouncer).
  const sql = postgres(env().DATABASE_URL, { prepare: false, max: 5 });
  return drizzle(sql, { schema, casing: "snake_case" });
}

type Db = ReturnType<typeof connect>;

// One shared connection pool, opened on first use (not at build time, when settings may be missing).
const globalForDb = globalThis as unknown as { db?: Db };
export const db = new Proxy({} as Db, {
  get: (_, prop) => Reflect.get((globalForDb.db ??= connect()), prop),
});
export { schema };
