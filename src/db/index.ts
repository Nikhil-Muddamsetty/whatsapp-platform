import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

// One shared database connection pool for the whole app.
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };
// prepare: false keeps it compatible with connection poolers (Supabase, PgBouncer).
const sql = (globalForDb.sql ??= postgres(env().DATABASE_URL, { prepare: false, max: 5 }));

export const db = drizzle(sql, { schema, casing: "snake_case" });
export { schema };
