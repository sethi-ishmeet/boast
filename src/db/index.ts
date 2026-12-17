import "reflect-metadata";
import { DataSource } from "typeorm";
import { entities } from "./entities";

// Next bundles pages and route handlers separately, and each bundle gets its own
// copy of the entity classes, so a connection is kept per copy.
const store = globalThis as unknown as { __boastDb?: Map<unknown, Promise<DataSource>> };

export function getDb(): Promise<DataSource> {
  const cache = (store.__boastDb ??= new Map());
  let db = cache.get(entities);
  if (!db) {
    db = new DataSource({
      type: "postgres",
      url: process.env.DATABASE_URL,
      entities,
      extra: { max: 5 },
    }).initialize();
    cache.set(entities, db);
  }
  return db;
}
