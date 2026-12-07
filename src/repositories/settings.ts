/** Tabel `settings` (key–value, §5) — ikut ter-backup bersama data. */
import { eq } from 'drizzle-orm';

import { settings } from '@/db/schema';
import type { Db } from '@/db/types';

export const SETTING = {
  lastBackupAt: 'last_backup_at',
} as const;

export function getSetting(db: Db, key: string): string | null {
  return db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).get()?.value ?? null;
}

export function setSetting(db: Db, key: string, value: string, now = Date.now()): void {
  db.insert(settings)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } })
    .run();
}
