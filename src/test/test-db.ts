/**
 * Database uji: driver Drizzle expo-sqlite yang SAMA dengan produksi,
 * dengan klien expo-sqlite tiruan di atas `node:sqlite` (in-memory).
 * Migrasi yang dijalankan = file migrasi asli di src/db/migrations.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import migrations from '@/db/migrations/migrations';
import * as schema from '@/db/schema';
import type { Db } from '@/db/types';

type Params = SQLInputValue[];

function createExpoLikeClient(sqlite: DatabaseSync) {
  const changesStmt = sqlite.prepare('SELECT changes() AS c, last_insert_rowid() AS id');
  return {
    prepareSync(source: string) {
      const stmt = sqlite.prepare(source);
      const exec = (params: Params, arrays: boolean) => {
        stmt.setReturnArrays(arrays);
        const rows = stmt.all(...params) as unknown[];
        const meta = changesStmt.get() as { c: number; id: number };
        return {
          changes: meta.c,
          lastInsertRowId: meta.id,
          getAllSync: () => rows,
          getFirstSync: () => rows[0] ?? null,
        };
      };
      return {
        executeSync: (params: Params = []) => exec(params, false),
        executeForRawResultSync: (params: Params = []) => exec(params, true),
        finalizeSync: () => {},
      };
    },
  };
}

export async function createTestDb(): Promise<{ db: Db; sqlite: DatabaseSync }> {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const db = drizzle(createExpoLikeClient(sqlite) as never, { schema }) as unknown as Db;
  await migrate(db as never, migrations);
  return { db, sqlite };
}
