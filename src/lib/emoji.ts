/**
 * Pisahkan emoji di depan nama kategori (Spesifikasi §6.2).
 * `🍜 Makanan` → { emoji: '🍜', name: 'Makanan' }
 * `Lainnya`    → { emoji: '📦', name: 'Lainnya' }
 *
 * Sengaja tanpa Unicode property escape (`\p{…}`) agar aman di semua engine:
 * token pertama dianggap emoji bila tidak mengandung huruf/angka Latin.
 */
export const DEFAULT_CATEGORY_EMOJI = '📦';

const LETTER_OR_DIGIT = /[A-Za-z0-9À-ɏ]/;

export function splitEmojiName(raw: string): { emoji: string; name: string } {
  const trimmed = raw.trim();
  const match = /^(\S+)\s+(.+)$/.exec(trimmed);
  if (match && !LETTER_OR_DIGIT.test(match[1])) {
    return { emoji: match[1], name: match[2].trim() };
  }
  return { emoji: DEFAULT_CATEGORY_EMOJI, name: trimmed };
}

/** Kebalikan dari `splitEmojiName`, untuk ekspor Excel. Emoji default tidak ditulis. */
export function joinEmojiName(emoji: string, name: string): string {
  return emoji && emoji !== DEFAULT_CATEGORY_EMOJI ? `${emoji} ${name}` : name;
}
