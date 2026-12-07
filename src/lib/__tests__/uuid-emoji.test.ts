import { DEFAULT_CATEGORY_EMOJI, joinEmojiName, splitEmojiName } from '../emoji';
import { uuidv7 } from '../uuid';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

describe('uuidv7', () => {
  it('format, versi 7, varian RFC', () => {
    const id = uuidv7();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('terurut waktu', () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a < b).toBe(true);
    expect(a.slice(0, 13)).toBe('018bcfe5-6800');
  });
  it('unik', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv7(1)));
    expect(ids.size).toBe(1000);
  });
});

describe('splitEmojiName', () => {
  it.each([
    ['🍜 Makanan', '🍜', 'Makanan'],
    ['👬🏻 Kehidupan sosial', '👬🏻', 'Kehidupan sosial'],
    ['♥️ Sedekah', '♥️', 'Sedekah'],
    ['🖼 Improvement', '🖼', 'Improvement'],
    ['🧘🏼 Kesehatan', '🧘🏼', 'Kesehatan'],
    ['Lainnya', DEFAULT_CATEGORY_EMOJI, 'Lainnya'],
    ['Edit saldo', DEFAULT_CATEGORY_EMOJI, 'Edit saldo'],
    ['  💰 Gaji ', '💰', 'Gaji'],
  ])('%s', (raw, emoji, name) => {
    expect(splitEmojiName(raw)).toEqual({ emoji, name });
  });
  it('round-trip untuk ekspor', () => {
    expect(joinEmojiName('🍜', 'Makanan')).toBe('🍜 Makanan');
    expect(joinEmojiName(DEFAULT_CATEGORY_EMOJI, 'Lainnya')).toBe('Lainnya');
  });
});
