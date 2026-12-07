import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Database sinkron (driver expo-sqlite). Repository memakai API sync
 * (`.run()/.all()/.get()`) karena transaksi Drizzle di expo-sqlite bersifat sinkron:
 * callback async akan commit sebelum query di dalamnya selesai.
 */
export type Db = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
