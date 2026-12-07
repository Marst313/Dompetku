import { DatabaseSync } from 'node:sqlite';

import journal from '@/db/migrations/meta/_journal.json';
import all from '@/db/migrations/migrations';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

describe('migrasi', () => {
  it('semua migrasi berjalan dari DB kosong', async () => {
    const { sqlite } = await createTestDb();
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r: unknown) => (r as { name: string }).name);
    expect(tables).toEqual([
      'assets',
      'categories',
      'gold_holdings',
      'gold_lots',
      'gold_prices',
      'import_batches',
      'quick_templates',
      'settings',
      'transactions',
    ]);
    const cols = sqlite.prepare('PRAGMA table_info(categories)').all().map((r: unknown) => (r as { name: string }).name);
    expect(cols).toEqual(expect.arrayContaining(['short_name', 'icon', 'color']));
  });
});

describe('upgrade dengan data lama', () => {
  it('0002 mempertahankan lot emas dari versi sebelumnya', () => {
    const sqlite = new DatabaseSync(':memory:');
    const m = all.migrations as Record<string, string>;
    const run = (sql: string) =>
      sql.split('--> statement-breakpoint').forEach((stmt: string) => stmt.trim() && sqlite.exec(stmt));
    // Terapkan 0000 & 0001 saja, isi data, lalu 0002.
    run(m.m0000);
    run(m.m0001);
    sqlite.exec(`INSERT INTO assets (id,name,type,opening_balance,is_archived,sort_order,created_at,updated_at) VALUES ('a','Emas','gold',0,0,0,1,1);
      INSERT INTO gold_lots (id,asset_id,side,occurred_at,amount,milligrams,price_per_gram,created_at,updated_at) VALUES ('l','a','buy',1,500000,100,5000000,1,1);`);
    run(m.m0002);
    const row = sqlite.prepare('SELECT * FROM gold_lots').get() as Record<string, unknown>;
    expect(row).toMatchObject({ id: 'l', amount: 500000, milligrams: 100, note: '', import_batch_id: null });
    // 0003: lot lama otomatis `trade` & belum ditinjau.
    run(m.m0003);
    expect(sqlite.prepare('SELECT kind, reviewed FROM gold_lots').get()).toMatchObject({ kind: 'trade', reviewed: 0 });
    expect(journal.entries).toHaveLength(4);
  });
});
