import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// A stand-in for D1 backed by SQLite in memory, covering the calls the Worker makes.
export function fakeDatabase(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../../internal/bundle/schema.sql", import.meta.url), "utf8"));

  const statement = (sql: string, params: unknown[] = []) => ({
    bind: (...values: unknown[]) => statement(sql, values),
    runNow: () => ({ success: true, meta: { changes: Number(db.prepare(sql).run(...(params as never[])).changes) } }),
    run: async () => statement(sql, params).runNow(),
    first: async () => db.prepare(sql).get(...(params as never[])) ?? null,
    all: async () => ({ success: true, results: db.prepare(sql).all(...(params as never[])) }),
  });
  return {
    prepare: (sql: string) => statement(sql),
    // Like D1, a batch is one transaction: all of it happens or none of it, with nothing in between.
    batch: async (statements: { runNow(): unknown }[]) => {
      db.exec("BEGIN");
      try {
        const out = statements.map((each) => each.runNow());
        db.exec("COMMIT");
        return out;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}
